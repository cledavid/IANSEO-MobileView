<?php
/**
 * Finals API: matches of a time slot and entry of ends.
 * The calculation (set points, winner, shoot-off) is IANSEO's own (UpdateArrowString).
 */
require_once(__DIR__ . '/common.php');
require_once('Common/Lib/ArrTargets.inc.php');
require_once('Common/Lib/Fun_Phases.inc.php');
require_once('Common/Lib/Fun_Modules.php');
require_once('Final/Fun_MatchTotal.inc.php');

$TourId = requestedTournament();
CreateTourSession($TourId);

function phaseName($first, $phase) {
    if ($phase == 0) return 'Final';
    if ($phase == 1) return 'Bronze match';
    return '1/' . namePhase($first, $phase) . ' final';
}

// Splits an arrow string into displayable values ('' = not entered).
function arrowValues($string, $length) {
    $string = str_pad($string, $length);
    $values = array();
    for ($i = 0; $i < strlen($string); $i++) {
        $values[] = $string[$i] === ' ' ? '' : strval(DecodeFromLetter($string[$i]));
    }
    return $values;
}

// The scheduled matches, individual and team, with their two opponents.
function scheduledSides($TourId, $slot) {
    $where = $slot === '' ? '' : "AND CONCAT(FSScheduledDate,' ',FSScheduledTime)=" . StrSafe_DB($slot);
    $sides = array();
    foreach (array(0, 1) as $team) {
        $p = $team ? 'Tf' : 'Fin';
        $table = $team ? 'TeamFinals' : 'Finals';
        $competitor = $team
            ? "LEFT JOIN Countries ON CoId=TfTeam AND CoTournament=TfTournament"
            : "LEFT JOIN Entries ON EnId=FinAthlete AND EnTournament=FinTournament LEFT JOIN Countries ON CoId=EnCountry AND CoTournament=EnTournament";
        $name = $team
            ? "IF(TfTeam=0, '', CONCAT(CoName, IF(TfSubTeam>0, CONCAT(' ', TfSubTeam), ''))) AS Name, '' AS Club"
            : "IF(FinAthlete=0, '', TRIM(CONCAT(UCASE(EnFirstName), ' ', EnName))) AS Name, CoName AS Club";
        $q = safe_r_sql("SELECT FSScheduledDate AS Day, FSScheduledTime AS Time, FSTarget AS Target, FSLetter AS Letter,
                FSMatchNo AS MatchNo, EvCode, EvEventName, EvFinalFirstPhase, EvMatchMode, EvFinalTargetType, GrPhase, $name,
                {$p}Score AS Score, {$p}SetScore AS SetScore, {$p}SetPointsByEnd AS SetPoints, {$p}Arrowstring AS Arrows,
                {$p}Tiebreak AS Tiebreak, {$p}TbClosest AS Closest, {$p}WinLose AS Winner, {$p}Confirmed AS Confirmed, {$p}Live AS Live
            FROM FinSchedule
            INNER JOIN $table ON {$p}Tournament=FSTournament AND {$p}Event=FSEvent AND {$p}MatchNo=FSMatchNo
            INNER JOIN Events ON EvTournament=FSTournament AND EvCode=FSEvent AND EvTeamEvent=FSTeamEvent
            INNER JOIN Grids ON GrMatchNo=FSMatchNo
            $competitor
            WHERE FSTournament=$TourId AND FSTeamEvent=$team AND FSScheduledDate>0 $where
            ORDER BY FSScheduledDate, FSScheduledTime, FSTarget+0, FSLetter, EvCode, FSMatchNo");
        while ($r = safe_fetch($q)) {
            $r->Team = $team;
            $sides[] = $r;
        }
    }
    return $sides;
}

// Groups the two sides of each match.
function pairs($sides) {
    $matches = array();
    foreach ($sides as $r) {
        $key = $r->Team . '|' . $r->EvCode . '|' . intdiv($r->MatchNo, 2);
        $matches[$key][$r->MatchNo % 2] = $r;
    }
    return array_filter($matches, function ($m) { return count($m) == 2; });
}

// Time slots and the suggested slot: the first one that still has a match to shoot.
function slots($TourId) {
    $slots = array();
    $open = '';
    foreach (pairs(scheduledSides($TourId, '')) as $m) {
        $key = $m[0]->Day . ' ' . $m[0]->Time;
        $slots[$key] = true;
        $pending = $m[0]->Name !== '' && $m[1]->Name !== '' && !$m[0]->Winner && !$m[1]->Winner;
        if ($pending and ($open === '' or $key < $open)) $open = $key;
    }
    ksort($slots);
    $keys = array_keys($slots);
    return array($keys, $open ?: ($keys[0] ?? ''));
}

function snapshot($TourId, $slot) {
    list($slots, $default) = slots($TourId);
    if (!in_array($slot, $slots)) $slot = $default;

    // Ends sent by the tablets but not imported yet (read only).
    $waiting = array();
    $q = safe_r_sql("SELECT IskDtTeamInd, IskDtEvent, IskDtMatchNo, IskDtEndNo FROM IskData
        WHERE IskDtTournament=$TourId AND IskDtType='M' AND TRIM(IskDtArrowstring)!=''");
    while ($r = safe_fetch($q)) {
        $waiting[$r->IskDtTeamInd . '|' . $r->IskDtEvent . '|' . $r->IskDtMatchNo][] = intval($r->IskDtEndNo) - 1;
    }

    $matches = array();
    $pendingPlaces = 0;
    $faces = array();
    if ($slot !== '') foreach (pairs(scheduledSides($TourId, $slot)) as $m) {
        ksort($m);
        $a = $m[0];
        if ($a->Name === '' or $m[1]->Name === '') { $pendingPlaces++; continue; }
        $obj = getEventArrowsParams($a->EvCode, $a->GrPhase, $a->Team, $TourId);
        $face = intval($a->EvFinalTargetType);
        if (!isset($faces[$face])) $faces[$face] = faceValues($face);
        $sides = array();
        foreach ($m as $r) {
            $arrows = arrowValues($r->Arrows, $obj->ends * $obj->arrows);
            $endScores = array();
            $string = str_pad($r->Arrows, $obj->ends * $obj->arrows);
            for ($i = 0; $i < $obj->ends; $i++) $endScores[] = ValutaArrowString(substr($string, $i * $obj->arrows, $obj->arrows));
            $tie = rtrim($r->Tiebreak);
            $sides[] = array(
                'matchNo' => intval($r->MatchNo), 'name' => $r->Name, 'club' => strval($r->Club),
                'target' => ltrim($r->Letter !== '' ? $r->Letter : $r->Target, '0'),
                'score' => intval($a->EvMatchMode ? $r->SetScore : $r->Score),
                'arrows' => $arrows, 'endScores' => $endScores,
                'setPoints' => $r->SetPoints === '' ? array() : explode('|', $r->SetPoints),
                'tie' => $tie === '' ? array() : arrowValues($tie, ceil(strlen($tie) / $obj->so) * $obj->so),
                'closest' => (bool)$r->Closest, 'winner' => (bool)$r->Winner,
                'waiting' => $waiting[$r->Team . '|' . $r->EvCode . '|' . $r->MatchNo] ?? array(),
            );
        }
        $matches[] = array(
            'team' => $a->Team, 'event' => $a->EvCode, 'eventName' => $a->EvEventName, 'matchNo' => intval($a->MatchNo),
            'phase' => phaseName($a->EvFinalFirstPhase, $a->GrPhase), 'sets' => (bool)$a->EvMatchMode,
            'ends' => intval($obj->ends), 'perEnd' => intval($obj->arrows), 'so' => intval($obj->so), 'face' => $face,
            'live' => (bool)($a->Live or $m[1]->Live), 'confirmed' => (bool)($a->Confirmed and $m[1]->Confirmed),
            'finished' => (bool)($a->Winner or $m[1]->Winner),
            'blocked' => isBlockedFor($TourId, $a->Team ? BIT_BLOCK_TEAM : BIT_BLOCK_IND),
            'sides' => $sides,
        );
    }

    return array('slots' => $slots, 'slot' => $slot, 'matches' => $matches, 'pendingPlaces' => $pendingPlaces,
        'faces' => (object)$faces);
}

function save($TourId, $in) {
    global $LetterPoint;
    $team = empty($in['team']) ? 0 : 1;
    $event = strval($in['event'] ?? '');
    $matchNo = intval($in['matchNo'] ?? -1);
    if (!preg_match('/^[a-z0-9_-]+$/i', $event) or $matchNo < 0) fail('Invalid match.');
    if (isBlockedFor($TourId, $team ? BIT_BLOCK_TEAM : BIT_BLOCK_IND)) fail('Finals are locked in IANSEO.', 423);

    $p = $team ? 'Tf' : 'Fin';
    $table = $team ? 'TeamFinals' : 'Finals';
    $r = safe_fetch(safe_r_sql("SELECT {$p}Arrowstring AS Arrows, {$p}Tiebreak AS Tiebreak, GrPhase, EvFinalTargetType
        FROM $table
        INNER JOIN Events ON EvTournament={$p}Tournament AND EvCode={$p}Event AND EvTeamEvent=$team
        INNER JOIN Grids ON GrMatchNo={$p}MatchNo
        WHERE {$p}Tournament=$TourId AND {$p}Event=" . StrSafe_DB($event) . " AND {$p}MatchNo=$matchNo"));
    if (!$r) fail('Match not found. Refresh the list.', 404);
    $obj = getEventArrowsParams($event, $r->GrPhase, $team, $TourId);
    $regular = $obj->ends * $obj->arrows;

    // "Closest to the centre": rewrite the last shoot-off series, marking it.
    if (($in['action'] ?? '') === 'closest') {
        $tie = rtrim($r->Tiebreak);
        if ($tie === '') fail('No shoot-off arrow entered.');
        $offset = intdiv(strlen($tie) - 1, $obj->so) * $obj->so;
        $letters = str_pad(substr($tie, $offset), $obj->so);
        UpdateArrowString($matchNo, $event, $team, $letters, $regular + $offset + 1, $regular + $offset + $obj->so, $TourId, 1);
        return;
    }

    $end = intval($in['end'] ?? -1);
    $shootOff = $end >= $obj->ends;
    $length = $shootOff ? $obj->so : $obj->arrows;
    $offset = ($shootOff ? $end - $obj->ends : $end) * $length;
    $new = $in['arrows'] ?? null;
    $previous = $in['previous'] ?? null;
    if ($end < 0 or $end > $obj->ends + 9 or !is_array($new) or count($new) !== intval($length) or !is_array($previous)) fail('Invalid end.');

    $string = str_pad($shootOff ? $r->Tiebreak : $r->Arrows, $offset + $length);
    $allowed = GetGoodLettersFromTgtId(intval($r->EvFinalTargetType));
    $letters = '';
    for ($i = 0; $i < $length; $i++) {
        $letter = $string[$offset + $i];
        $current = $letter === ' ' ? '' : strval(DecodeFromLetter($letter));
        // The end has changed since it was displayed (tablet, PC): do not overwrite it.
        if ($current !== strval($previous[$i] ?? '')) fail('This end has just changed elsewhere. Check before trying again.', 409);
        $value = strval($new[$i]);
        if ($value !== $current) {
            $letter = $value === '' ? ' ' : GetLetterFromPrint($value, $allowed ? array_intersect_key($LetterPoint, array_flip($allowed)) : null);
            if ($value !== '' and $letter === ' ') fail("Impossible value on this face: $value");
        }
        $letters .= $letter;
    }
    $start = ($shootOff ? $regular : 0) + $offset + 1;
    UpdateArrowString($matchNo, $event, $team, $letters, $start, $start + $length - 1, $TourId);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    checkPin();
    $in = requestBody();
    // "check": the app verifies the code before calling IANSEO's functions.
    if (($in['action'] ?? '') === 'check') answer(array('ok' => true));
    save($TourId, $in);
}

answer(snapshot($TourId, strval($_GET['slot'] ?? '')));
