<?php
/**
 * Target plan API: sessions, placed archers, faces and moves.
 * Changes are protected by the code stored in pin.php.
 */
require_once(__DIR__ . '/common.php');

// ---------- Reading ----------
function personKey($r) {
    return $r->EnCode !== '' ? $r->EnCode : mb_strtolower($r->EnFirstName . '|' . $r->EnName);
}

function readEntries($TourId) {
    $q = safe_r_sql("SELECT EnId, EnCode, EnFirstName, EnName, EnDivision, EnClass, CoCode, CoName,
            QuSession, QuTarget, QuLetter, QuHits,
            (SELECT TfName FROM TargetFaces WHERE TfTournament=EnTournament AND TfId=EnTargetFace LIMIT 1) AS Face
        FROM Entries
        INNER JOIN Qualifications ON QuId=EnId
        LEFT JOIN Countries ON CoId=EnCountry AND CoTournament=EnTournament
        WHERE EnTournament=$TourId AND EnAthlete=1
        ORDER BY EnFirstName, EnName, QuSession, EnId");
    $rows = array();
    while ($r = safe_fetch($q)) $rows[] = $r;
    return $rows;
}

function snapshot($TourId) {
    $q = safe_r_sql("SELECT ToBlock FROM Tournament WHERE ToId=$TourId");
    $tour = safe_fetch($q);

    $sessions = array();
    $q = safe_r_sql("SELECT SesOrder, SesName, SesTar4Session, SesAth4Target, SesFirstTarget FROM Session
        WHERE SesTournament=$TourId AND SesType='Q' ORDER BY SesOrder");
    while ($r = safe_fetch($q)) {
        $sessions[] = array('n' => intval($r->SesOrder), 'name' => $r->SesName !== '' ? $r->SesName : 'Session ' . $r->SesOrder,
            'first' => intval($r->SesFirstTarget), 'targets' => intval($r->SesTar4Session), 'places' => intval($r->SesAth4Target));
    }

    $people = array();
    foreach (readEntries($TourId) as $r) {
        $key = personKey($r);
        if (!isset($people[$key])) {
            $people[$key] = array('id' => intval($r->EnId), 'name' => trim($r->EnFirstName . ' ' . $r->EnName),
                'licence' => $r->EnCode, 'club' => strval($r->CoName), 'clubCode' => strval($r->CoCode),
                'entries' => array());
        }
        $people[$key]['entries'][] = array('id' => intval($r->EnId), 'session' => intval($r->QuSession),
            'target' => intval($r->QuTarget), 'letter' => $r->QuLetter, 'category' => $r->EnDivision . $r->EnClass,
            'face' => strval($r->Face), 'shot' => $r->QuHits > 0);
    }

    return array('blocked' => (bool)($tour->ToBlock & BIT_BLOCK_PARTICIPANT),
        'sessions' => $sessions, 'people' => array_values($people), 'finals' => finalFaces($TourId));
}

// Faces of the finals: what IANSEO schedules on each target, time slot by time slot,
// whether the archers are known or not.
function finalFaces($TourId) {
    $q = safe_r_sql("SELECT FSScheduledDate AS Day, FSScheduledTime AS Time, FSTarget+0 AS Target, FSLetter AS Letter,
            TarDescr, EvTargetSize, GROUP_CONCAT(DISTINCT FSEvent ORDER BY EvProgr SEPARATOR ', ') AS Events
        FROM FinSchedule
        INNER JOIN Events ON EvTournament=FSTournament AND EvCode=FSEvent AND EvTeamEvent=FSTeamEvent
        INNER JOIN Targets ON TarId=EvFinalTargetType
        WHERE FSTournament=$TourId AND FSScheduledDate>0 AND FSTarget+0>0
        GROUP BY FSScheduledDate, FSScheduledTime, FSTarget+0, FSLetter, TarDescr, EvTargetSize
        ORDER BY FSScheduledDate, FSScheduledTime, FSTarget+0, FSLetter");
    $slots = array();
    while ($r = safe_fetch($q)) {
        $key = $r->Day . ' ' . $r->Time;
        $letter = preg_match('/[A-Z]$/', $r->Letter) ? substr($r->Letter, -1) : '';
        $slots[$key][] = array('target' => intval($r->Target), 'letter' => $letter,
            'face' => get_text($r->TarDescr) . ' ' . intval($r->EvTargetSize) . ' cm', 'events' => $r->Events);
    }
    $finals = array();
    foreach ($slots as $slot => $places) $finals[] = array('slot' => $slot, 'places' => $places);
    return $finals;
}

// ---------- Writing ----------
function findEntry($TourId, $id) {
    foreach (readEntries($TourId) as $r) {
        if (intval($r->EnId) === $id) return $r;
    }
    fail('Entry not found. Refresh the list.', 404);
}

function moveEntry($TourId, $id, $session, $position) {
    $entry = findEntry($TourId, $id);
    $q = safe_r_sql("SELECT SesTar4Session, SesAth4Target, SesFirstTarget FROM Session
        WHERE SesTournament=$TourId AND SesType='Q' AND SesOrder=$session");
    if (!($ses = safe_fetch($q))) fail('Unknown session.');

    $changesSession = intval($entry->QuSession) !== $session;
    if ($changesSession and $entry->QuHits > 0) fail('Arrows are already entered: cannot change session.', 409);

    $target = 0;
    $letter = '';
    $targetNo = '';
    if ($position !== '') {
        if (!preg_match('/^(\d{1,3})([A-Z])$/', $position, $m)) fail('Invalid target.');
        $target = intval($m[1]);
        $letter = $m[2];
        if ($target < $ses->SesFirstTarget or $target >= $ses->SesFirstTarget + $ses->SesTar4Session
            or ord($letter) - 64 > $ses->SesAth4Target) fail('This place does not exist in this session.');
        foreach (readEntries($TourId) as $r) {
            if (intval($r->EnId) !== $id and intval($r->QuSession) === $session
                and intval($r->QuTarget) === $target and $r->QuLetter === $letter) {
                fail('Place already taken by ' . $r->EnFirstName . ' ' . $r->EnName . '.', 409);
            }
        }
        $targetNo = $session . str_pad($target, 3, '0', STR_PAD_LEFT) . $letter;
    } else if ($changesSession) {
        $taken = 0;
        foreach (readEntries($TourId) as $r) {
            if (intval($r->QuSession) === $session) $taken++;
        }
        if ($taken >= $ses->SesTar4Session * $ses->SesAth4Target) fail('This session is full.', 409);
    }

    safe_w_sql("UPDATE Qualifications SET QuSession=$session, QuTarget=$target, QuLetter=" . StrSafe_DB($letter)
        . ", QuTargetNo=" . StrSafe_DB($targetNo) . ", QuBacknoPrinted=0, QuTimestamp=QuTimestamp WHERE QuId=$id");
    $now = StrSafe_DB(date('Y-m-d H:i:s'));
    safe_w_sql("UPDATE Entries SET EnTimestamp=$now, EnMainInfoUpdate=$now WHERE EnId=$id");
}

// ---------- Request ----------
$TourId = requestedTournament();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    checkPin();
    $in = requestBody();
    if (isBlockedFor($TourId, BIT_BLOCK_PARTICIPANT)) fail('Participants are locked in IANSEO.', 423);

    if (($in['action'] ?? '') !== 'move') fail('Unknown action.');
    moveEntry($TourId, intval($in['id'] ?? 0), intval($in['session'] ?? 0), strtoupper(strval($in['position'] ?? '')));
}

answer(snapshot($TourId));
