/* ── Phase 7.2: ONE USER — ONE ACTIVE ROOM — ONE ACTIVE MATCH ────────────────
   READ-ONLY diagnostics for existing data written before the invariant was
   enforced. Nothing here deletes or mutates rows.

   "Active participation" is defined exactly like ActiveRoomGuard:
     RoomPlayer in a Room whose Status is Waiting or Playing, or
     RoomPlayer in a Room that still has a RoomMatch with Status = 'Active'.
   Finished / Aborted rooms and temporary disconnects are NOT active.
──────────────────────────────────────────────────────────────────────────── */

/* 1) Users attached to more than one active room (the reproduced defect). */
WITH ActiveMembership AS (
    SELECT rp.UserId, rp.RoomId, r.Status AS RoomStatus,
           CASE WHEN EXISTS (SELECT 1 FROM RoomMatches m
                             WHERE m.RoomId = r.Id AND m.Status = 'Active')
                THEN 1 ELSE 0 END AS HasActiveMatch
    FROM RoomPlayers rp
    JOIN Rooms r ON r.Id = rp.RoomId
    WHERE r.Status IN ('Waiting', 'Playing')
       OR EXISTS (SELECT 1 FROM RoomMatches m WHERE m.RoomId = r.Id AND m.Status = 'Active')
)
SELECT a.UserId, COUNT(*) AS ActiveRoomCount,
       STUFF((SELECT ',' + CONVERT(varchar(12), x.RoomId)
              FROM ActiveMembership x WHERE x.UserId = a.UserId
              ORDER BY x.RoomId FOR XML PATH('')), 1, 1, '') AS RoomIds,
       STUFF((SELECT ',' + x.RoomStatus
              FROM ActiveMembership x WHERE x.UserId = a.UserId
              ORDER BY x.RoomId FOR XML PATH('')), 1, 1, '') AS RoomStatuses
FROM ActiveMembership a
GROUP BY a.UserId
HAVING COUNT(*) > 1
ORDER BY a.UserId;

/* 2) Users participating in more than one Active match at once. */
SELECT rp.UserId, COUNT(DISTINCT m.Id) AS ActiveMatchCount,
       STUFF((SELECT DISTINCT ',' + CONVERT(varchar(40), m2.Id)
              FROM RoomMatches m2
              JOIN RoomPlayers rp2 ON rp2.RoomId = m2.RoomId
              WHERE rp2.UserId = rp.UserId AND m2.Status = 'Active'
              FOR XML PATH('')), 1, 1, '') AS MatchIds
FROM RoomPlayers rp
JOIN RoomMatches m ON m.RoomId = rp.RoomId AND m.Status = 'Active'
GROUP BY rp.UserId
HAVING COUNT(DISTINCT m.Id) > 1
ORDER BY rp.UserId;

/* 3) Inconsistent active-match references (informational). */
-- 3a. Active match whose room is not Playing.
SELECT m.Id AS MatchId, m.RoomId, r.Status AS RoomStatus, m.StartedAt
FROM RoomMatches m
JOIN Rooms r ON r.Id = m.RoomId
WHERE m.Status = 'Active' AND r.Status <> 'Playing'
ORDER BY m.StartedAt;

-- 3b. Playing room with no Active match (left over after a crash).
SELECT r.Id AS RoomId, r.Title, r.HostId, r.StartedAt
FROM Rooms r
WHERE r.Status = 'Playing'
  AND NOT EXISTS (SELECT 1 FROM RoomMatches m WHERE m.RoomId = r.Id AND m.Status = 'Active')
ORDER BY r.Id;

/* 4) Abandoned / unusable waiting rooms (informational, never auto-deleted). */
-- 4a. Waiting room with no members.
SELECT r.Id AS RoomId, r.Title, r.RoomCode, r.HostId, r.CreatedAt
FROM Rooms r
WHERE r.Status = 'Waiting'
  AND NOT EXISTS (SELECT 1 FROM RoomPlayers rp WHERE rp.RoomId = r.Id)
ORDER BY r.CreatedAt;

-- 4b. Waiting room whose host is not a member.
SELECT r.Id AS RoomId, r.Title, r.RoomCode, r.HostId, r.CreatedAt
FROM Rooms r
WHERE r.Status = 'Waiting'
  AND NOT EXISTS (SELECT 1 FROM RoomPlayers rp WHERE rp.RoomId = r.Id AND rp.UserId = r.HostId)
ORDER BY r.CreatedAt;

-- 4c. Old waiting rooms nobody has touched (CURRENT_TIMESTAMP, not a cutoff).
SELECT r.Id AS RoomId, r.Title, r.RoomCode, r.HostId, r.CreatedAt,
       (SELECT COUNT(*) FROM RoomPlayers rp WHERE rp.RoomId = r.Id) AS PlayerCount
FROM Rooms r
WHERE r.Status = 'Waiting'
ORDER BY r.CreatedAt;

/* 5) Historical membership in terminal rooms: expected, must NOT block.
   Listed only so a reviewer does not mistake it for a conflict. */
SELECT r.Status AS RoomStatus, COUNT(*) AS MembershipRows
FROM RoomPlayers rp
JOIN Rooms r ON r.Id = rp.RoomId
WHERE r.Status IN ('Finished', 'Aborted')
  AND NOT EXISTS (SELECT 1 FROM RoomMatches m WHERE m.RoomId = r.Id AND m.Status = 'Active')
GROUP BY r.Status;

/* 6) Per-user snapshot to decide reconciliation manually (example user 116).
   Replace @UserId. Shows the primary room the API would report (live first,
   then newest) and every other active room. */
DECLARE @UserId int = 1;
SELECT rp.UserId, r.Id AS RoomId, r.RoomCode, r.Title, r.Status AS RoomStatus,
       r.HostId, CASE WHEN r.HostId = rp.UserId THEN 1 ELSE 0 END AS IsHost,
       m.Id AS ActiveMatchId, r.CreatedAt,
       ROW_NUMBER() OVER (ORDER BY
           CASE WHEN m.Id IS NOT NULL OR r.Status = 'Playing' THEN 0 ELSE 1 END,
           r.CreatedAt DESC, r.Id) AS PrimaryOrder
FROM RoomPlayers rp
JOIN Rooms r ON r.Id = rp.RoomId
LEFT JOIN RoomMatches m ON m.RoomId = r.Id AND m.Status = 'Active'
WHERE rp.UserId = @UserId
  AND (r.Status IN ('Waiting', 'Playing')
       OR EXISTS (SELECT 1 FROM RoomMatches m2 WHERE m2.RoomId = r.Id AND m2.Status = 'Active'))
ORDER BY PrimaryOrder;
