# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Identity Integrity**: Every user-authored record (`users/{uid}`, `videos`, `videoLikes`, `comments`, `following`, `savedVideos`) must enforce `authorId == request.auth.uid` (or `userId == request.auth.uid` / `uid == request.auth.uid`) and require `request.auth.token.email_verified == true`.
2. **PII Isolation**: Public `users/{userId}` profiles contain zero PII (`email`, `phone`, `address` are strictly forbidden by `hasOnly()`).
3. **Referential Integrity**: Comments must reference either an existing `/videos/{videoId}` document via `exists(...)` or one of the 6 curated starter clip IDs (`starter_1` through `starter_6`).
4. **Deterministic Like Keying & Atomicity**: `videoLikes/{likeId}` must use `likeId == videoId + '_' + request.auth.uid`, preventing duplicate likes per user. When updating `videos/{videoId}.likesCount`, `existsAfter` / `!existsAfter` enforces atomic sync with `videoLikes`.
5. **Strict Key & Size Bounds**: Every collection checks `hasAll` and `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` on document IDs, and `.size()` limits on all strings.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`; `createdAt` is immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Video Create**: `videos/vid_1` with `authorId: "other_user_uid"` when signed in as `attacker_uid` -> `PERMISSION_DENIED`.
2. **Shadow Ghost Field on Video Create**: `videos/vid_2` with valid fields plus `isVerified: true` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Creating a comment with `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
4. **PII Injection into Public User Profile**: `users/attacker_uid` with `email: "leak@example.com"` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Creating `videos/` with a 200-character or `$$$` document ID -> `PERMISSION_DENIED`.
6. **Orphaned Comment**: Creating `comments/c1` referencing `videoId: "nonexistent_video_999"` -> `PERMISSION_DENIED`.
7. **Duplicate / Spoofed Like ID**: Creating `videoLikes/random_id` instead of `${videoId}_${uid}` -> `PERMISSION_DENIED`.
8. **Unpaired LikesCount Manipulation**: Updating `videos/vid_1` `likesCount` without creating/deleting `videoLikes/vid_1_${uid}` in the same atomic batch -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating a comment with `createdAt: Timestamp(1999, 1, 1)` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Updating `videos/vid_1` to change `authorId` or `createdAt` -> `PERMISSION_DENIED`.
11. **Oversized Caption / Resource Exhaustion**: Creating `videos/vid_3` with a 5,000-character `caption` -> `PERMISSION_DENIED`.
12. **Cross-User Comment Deletion**: Deleting `comments/c_victim` when signed in as `attacker_uid != victim_uid` -> `PERMISSION_DENIED`.
