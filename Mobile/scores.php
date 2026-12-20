<?php
/**
 * Scores API: entry status by target and correction of a qualification end.
 * Saving and recalculating the rankings follow Qualification/UpdateArrow.php.
 */
require_once(__DIR__ . '/common.php');
require_once('Common/Lib/ArrTargets.inc.php');
require_once('Qualification/Fun_Qualification.local.inc.php');
require_once('Common/Fun_Sessions.inc.php');
require_once('Common/Lib/Obj_RankFactory.php');

$TourId = requestedTournament();
// IANSEO's calculation functions read the competition from the PHP session
// (a throwaway session: the app sends no cookie).
CreateTourSession($TourId);

function distanceInfo($TourId, $session, $dist) {
    $q = safe_r_sql("SELECT DiEnds, DiArrows FROM DistanceInformation
        WHERE DiTournament=$TourId AND DiSession=$session AND DiDistance=$dist AND DiType='Q'");
    $r = safe_fetch($q);
    if (!$r or !$r->DiEnds or !$r->DiArrows) fail('The number of ends is not set in IANSEO for this session.');
    return array(intval($r->DiEnds), intval($r->DiArrows));
}

function archerRow($TourId, $id, $dist) {
    $q = safe_r_sql("SELECT QuSession, QuD{$dist}Arrowstring AS Arrows, TfT{$dist} AS Face
        FROM Qualifications
        INNER JOIN Entries ON EnId=QuId
        LEFT JOIN TargetFaces ON TfTournament=EnTournament AND TfId=EnTargetFace
        WHERE QuId=$id AND EnTournament=$TourId AND EnAthlete=1");
    $r = safe_fetch($q);
    if (!$r) fail('Archer not found. Refresh the list.', 404);
    return $r;
}

function snapshot($TourId, $session, $dist) {
    $tour = safe_fetch(safe_r_sql("SELECT ToNumDist FROM Tournament WHERE ToId=$TourId"));
    $sessions = array();
    $q = safe_r_sql("SELECT SesOrder, SesName FROM Session WHERE SesTournament=$TourId AND SesType='Q' ORDER BY SesOrder");
    while ($r = safe_fetch($q)) {
        $sessions[] = array('n' => intval($r->SesOrder), 'name' => $r->SesName !== '' ? $r->SesName : 'Session ' . $r->SesOrder);
    }
    if (!$sessions) fail('No session defined in IANSEO.');
    if (!in_array($session, array_column($sessions, 'n'))) $session = $sessions[0]['n'];
    $dist = max(1, min($dist, intval($tour->ToNumDist)));
    list($ends, $perEnd) = distanceInfo($TourId, $session, $dist);

    // Ends sent by the tablets but not imported yet (read only).
    $waiting = array();
    $q = safe_r_sql("SELECT IskDtTargetNo, IskDtEndNo, IskDtArrowstring FROM IskData
        WHERE IskDtTournament=$TourId AND IskDtType='Q' AND IskDtDistance=$dist AND IskDtTargetNo LIKE '$session.%'");
    while ($r = safe_fetch($q)) {
        if (strlen(str_replace(' ', '', $r->IskDtArrowstring)) == $perEnd) $waiting[$r->IskDtTargetNo][] = intval($r->IskDtEndNo) - 1;
    }

    $archers = array();
    $faces = array();
    $q = safe_r_sql("SELECT EnId, EnFirstName, EnName, EnDivision, EnClass, QuTarget, QuLetter, QuIrmType,
            QuD{$dist}Arrowstring AS Arrows, QuD{$dist}Score AS DistScore, QuScore, QuSigned, TfT{$dist} AS Face
        FROM Entries
        INNER JOIN Qualifications ON QuId=EnId
        LEFT JOIN TargetFaces ON TfTournament=EnTournament AND TfId=EnTargetFace
        WHERE EnTournament=$TourId AND EnAthlete=1 AND QuSession=$session AND QuTarget>0
        ORDER BY QuTarget, QuLetter");
    while ($r = safe_fetch($q)) {
        $face = intval($r->Face);
        if (!isset($faces[$face])) $faces[$face] = faceValues($face);
        $string = str_pad($r->Arrows, $ends * $perEnd);
        $arrows = array();
        for ($i = 0; $i < $ends * $perEnd; $i++) {
            $arrows[] = $string[$i] === ' ' ? '' : strval(DecodeFromLetter($string[$i]));
        }
        $endScores = array();
        for ($i = 0; $i < $ends; $i++) $endScores[] = ValutaArrowString(substr($string, $i * $perEnd, $perEnd));
        $archers[] = array('id' => intval($r->EnId), 'name' => trim($r->EnFirstName . ' ' . $r->EnName),
            'category' => $r->EnDivision . $r->EnClass, 'target' => intval($r->QuTarget), 'letter' => $r->QuLetter,
            'out' => $r->QuIrmType > 0, 'arrows' => $arrows, 'endScores' => $endScores,
            'score' => intval($r->DistScore), 'total' => intval($r->QuScore), 'face' => $face,
            'signed' => (bool)($r->QuSigned & (1 << $dist)),
            'waiting' => $waiting[$session . '.' . $r->QuTarget . $r->QuLetter] ?? array());
    }

    return array('blocked' => isBlockedFor($TourId, BIT_BLOCK_QUAL), 'sessions' => $sessions, 'session' => $session,
        'distances' => intval($tour->ToNumDist), 'dist' => $dist, 'ends' => $ends, 'perEnd' => $perEnd,
        'faces' => (object)$faces, 'archers' => $archers);
}

function recalculate($TourId, $id, $dist, $scoreChanged) {
    $r = safe_fetch(safe_r_sql("SELECT CONCAT(EnDivision,EnClass) AS Category, EnCountry FROM Entries WHERE EnId=$id"));
    CalcQualRank($dist, $r->Category);
    CalcQualRank(0, $r->Category);
    $tour = safe_fetch(safe_r_sql("SELECT ToElabTeam!=127 AS MakeTeams FROM Tournament WHERE ToId=$TourId"));
    if ($tour->MakeTeams) MakeTeams($r->EnCountry, $r->Category);

    $events = array();
    $q = safe_r_sql("SELECT DISTINCT IndEvent FROM Individuals WHERE IndTournament=$TourId AND IndId=$id");
    while ($row = safe_fetch($q)) {
        $events[] = $row->IndEvent;
        runJack("QRRankUpdate", $TourId, array("Event" => $row->IndEvent, "Team" => 0, "TourId" => $TourId));
    }
    if ($events) {
        Obj_RankFactory::create('Abs', array('events' => $events, 'dist' => $dist))->calculate();
        $abs = Obj_RankFactory::create('Abs', array('events' => $events, 'dist' => 0));
        if ($abs->calculate()) {
            foreach ($abs->getEventsRankChanged() as $e) {
                ResetShootoff($e, 0, 0);
                ResetElimRows($e, 1);
                ResetElimRows($e, 2);
            }
        }
    }

    $events = array();
    $q = safe_r_sql("SELECT DISTINCT TecEvent FROM TeamEligibleComponent WHERE TecTournament=$TourId AND TecId=$id");
    while ($row = safe_fetch($q)) $events[] = $row->TecEvent;
    if ($events) {
        $abs = Obj_RankFactory::create('AbsTeam', array('events' => $events));
        if ($abs->calculate()) {
            foreach ($abs->getEventsRankChanged() as $e) ResetShootoff($e, 1, 0);
            foreach ($abs->getEventsChanged() as $e) {
                runJack("QRRankUpdate", $TourId, array("Event" => $e, "Team" => 1, "TourId" => $TourId));
            }
            foreach ($abs->getEventsTeamMemberChanged() as $e) {
                runJack("QRTeamComponentUpdate", $TourId, array("Event" => $e, "TourId" => $TourId));
            }
        }
    }
}

function saveEnd($TourId, $in) {
    global $LetterPoint;
    if (isBlockedFor($TourId, BIT_BLOCK_QUAL)) fail('Qualifications are locked in IANSEO.', 423);

    $id = intval($in['id'] ?? 0);
    $dist = intval($in['dist'] ?? 0);
    $end = intval($in['end'] ?? -1);
    if ($dist < 1 or $dist > 8) fail('Invalid distance.');
    $archer = archerRow($TourId, $id, $dist);
    list($ends, $perEnd) = distanceInfo($TourId, intval($archer->QuSession), $dist);
    $new = $in['arrows'] ?? null;
    $previous = $in['previous'] ?? null;
    if ($end < 0 or $end >= $ends or !is_array($new) or count($new) !== $perEnd or !is_array($previous)) fail('Invalid end.');

    $string = str_pad($archer->Arrows, $ends * $perEnd);
    $offset = $end * $perEnd;
    $allowed = GetGoodLettersFromTgtId(intval($archer->Face));
    for ($i = 0; $i < $perEnd; $i++) {
        $letter = $string[$offset + $i];
        $current = $letter === ' ' ? '' : strval(DecodeFromLetter($letter));
        // The end has changed since it was displayed (tablet, PC): do not overwrite it.
        if ($current !== strval($previous[$i] ?? '')) fail('This end has just changed elsewhere. Check before trying again.', 409);
        $value = strval($new[$i]);
        if ($value === $current) continue;
        if ($value === '') {
            $string[$offset + $i] = ' ';
            continue;
        }
        $code = GetLetterFromPrint($value, $allowed ? array_intersect_key($LetterPoint, array_flip($allowed)) : null);
        if ($code === ' ') fail("Impossible value on this face: $value");
        $string[$offset + $i] = $code;
    }

    $tour = safe_fetch(safe_r_sql("SELECT ToGoldsChars, ToXNineChars FROM Tournament WHERE ToId=$TourId"));
    $face = safe_fetch(safe_r_sql("SELECT TfGoldsChars, TfXNineChars, TfGoldsChars{$dist} AS G, TfXNineChars{$dist} AS X
        FROM Entries INNER JOIN TargetFaces ON TfTournament=EnTournament AND TfId=EnTargetFace WHERE EnId=$id"));
    $golds = ($face->G ?? '') ?: (($face->TfGoldsChars ?? '') ?: $tour->ToGoldsChars);
    $xnines = ($face->X ?? '') ?: (($face->TfXNineChars ?? '') ?: $tour->ToXNineChars);
    list($score, $gold, $xnine) = ValutaArrowStringGX($string, $golds, $xnines);

    $old = safe_fetch(safe_r_sql("SELECT QuD{$dist}Score AS Score FROM Qualifications WHERE QuId=$id"));
    $sum = function ($field) {
        $columns = array();
        for ($i = 1; $i <= 8; $i++) $columns[] = "QuD{$i}$field";
        return implode('+', $columns);
    };
    $strings = array();
    for ($i = 1; $i <= 8; $i++) $strings[] = "trim(QuD{$i}Arrowstring)";

    safe_w_sql("UPDATE Qualifications SET
            QuD{$dist}Arrowstring=" . StrSafe_DB($string) . ",
            QuD{$dist}Score=" . intval($score) . ",
            QuD{$dist}Gold=" . intval($gold) . ",
            QuD{$dist}Xnine=" . intval($xnine) . ",
            QuD{$dist}Hits=" . strlen(str_replace(' ', '', $string)) . ",
            QuConfirm = QuConfirm & " . (255 - (1 << $dist)) . ",
            QuSigned = QuSigned & " . (255 - (1 << $dist)) . ",
            QuScore=" . $sum('Score') . ",
            QuGold=" . $sum('Gold') . ",
            QuXnine=" . $sum('Xnine') . ",
            QuHits=" . $sum('Hits') . ",
            QuArrow=length(replace(concat(" . implode(',', $strings) . "), 'A', '')),
            QuTimestamp=" . StrSafe_DB(date('Y-m-d H:i:s')) . "
        WHERE QuId=$id");

    runJack("QualArrUpdate", $TourId, array("Dist" => $dist, "Index" => $offset, "Id" => $id, "Point" => strval($new[0]), "TourId" => $TourId));
    if ($old->Score != $score and ($_SESSION['TourLocRule'] ?? '') == 'LANC') CalculateDropWeight($id, $golds);
    recalculate($TourId, $id, $dist, $old->Score != $score);
}

$session = intval($_GET['session'] ?? 1);
$dist = intval($_GET['dist'] ?? 1);
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    checkPin();
    saveEnd($TourId, requestBody());
}

answer(snapshot($TourId, $session, $dist));
