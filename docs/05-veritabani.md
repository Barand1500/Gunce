# 05 — Veritabanı (Taslak)

> Kimlik ve organizasyon tabloları artık gerçek: `prisma/schema.prisma` (Aşama 1).
> Diğer tablolar hâlâ taslak; ilgili modül veritabanına taşınırken şemaya eklenecek.
>
> Komutlar: `npx prisma generate` (istemci, `npm install` sonrası otomatik) ·
> `npx prisma migrate dev --name <ad>` (geliştirmede, veritabanı olan bir makinede) ·
> `npx prisma migrate deploy` (sunucuda).

## Tablolar

| Tablo | Amaç | Önemli alanlar |
|-------|------|----------------|
| `Branch` ✅ | Şube | name, city, isActive |
| `User` ✅ | Kullanıcı | name, email, role (`OWNER`/`MANAGER`/`EMPLOYEE`), title, branchId, avatar, phone, isActive; banned/banReason/banExpires (admin eklentisi) |
| `Session` ✅, `Account` ✅, `Verification` ✅ | Oturum, şifre özeti (scrypt), e-posta kodları (özetlenmiş) | Better Auth tarafından yönetilir. `Session.impersonatedBy`: bakış modunu açan patron |
| `KnownDevice` ✅ | Bu kişinin daha önce giriş yaptığı cihazlar | userId, deviceHash (cihaz çerezinin SHA-256'sı), label ("Chrome · Windows"), firstSeenAt, lastSeenAt — tanımadığı cihazdan girişte bildirim |
| `Invite` ✅ | Davet | codeHash (SHA-256, kodun kendisi saklanmaz), email, name, role, title, branchId, invitedById, expiresAt, usedAt — tek kullanımlık, 7 gün |
| `Project` | Proje | name, client, description, color, status, startDate, dueDate, branchId — **ilerleme sütunu yok**, görevlerden hesaplanır (docs/03 › Projeler) |
| `ProjectMember` | Proje ↔ kullanıcı | projectId, userId |
| `Milestone` | Proje aşaması | projectId, title, dueDate, order (sıra), doneAt? (yalnızca elle tamamlandıysa), reopenedAt? ("yeniden aç" anı) |
| `Task` | Görev | title, description, status, priority, dueDate, doneAt?, projectId, milestoneId? (aynı projenin aşaması; aşama silinirse NULL), assigneeId, createdById |
| `DailyReport` | Günlük rapor | userId, date, content, status (`SUBMITTED`/`APPROVED`/`CHANGES_REQUESTED`) |
| `ReportLink` | Rapor ↔ proje/görev | reportId, projectId?, taskId? |
| `Attachment` | Dosya | ownerId, kind (`IMAGE`/`VIDEO`/`FILE`), path, size, mime, reportId?/taskId?/commentId? |
| `Comment` | Yorum | authorId, body, reportId?/taskId? |
| `Reaction` | Tepki | userId, type, reportId?/commentId? |
| `Notification` ✅ | Bildirim | userId, type (şimdilik yalnızca `SECURITY` yazılıyor), title, body, href, readAt, createdAt |
| `Reminder` | Hatırlatma kuralı | type, time, days, channels, isActive |
| `Setting` | Anahtar–değer ayarlar | key, value (JSON). SMTP şifresi **şifrelenerek** saklanır |
| `ActivityLog` | Olay günlüğü | actorId, action, entity, entityId, meta — asistan bu tablodan beslenir |

## İlişkiler (özet)

```
Branch 1─N User
Branch 1─N Project 1─N Task
Project N─N User (ProjectMember)
User 1─N DailyReport 1─N Attachment
DailyReport 1─N Comment
User 1─N Notification
User 1─N KnownDevice
```

## Göçler

| Göç | İçerik |
|-----|--------|
| `20261216000000_guvenlik` | User: phone, banned, banReason, banExpires · Session: impersonatedBy · yeni `known_device` ve `notification` tabloları. Elle yazıldı; ilk gerçek MySQL'de `migrate deploy` ile denenmeli |

## Depolama

- Dosyalar diskte: `UPLOAD_DIR/<yıl>/<ay>/<uuid>.<uzantı>`
- Veritabanında yalnızca yol, boyut ve tür tutulur.
- Limitler (`Setting`): `storage.maxFileMB`, `storage.maxVideoMB`, `storage.quotaGB`.
