# 05 — Veritabanı (Taslak)

> Bu bir taslaktır. Kesin şema Aşama 1'de `prisma/schema.prisma` içinde oluşturulacak
> ve bu doküman ona göre güncellenecek.

## Tablolar

| Tablo | Amaç | Önemli alanlar |
|-------|------|----------------|
| `Branch` | Şube | name, city, isActive |
| `User` | Kullanıcı | name, email, role (`OWNER`/`MANAGER`/`EMPLOYEE`), branchId, avatar, isActive |
| `Session`, `Account`, `Verification` | Oturum, şifre, e-posta kodları | Better Auth tarafından yönetilir |
| `Project` | Proje | name, client, description, color, status, progress, startDate, dueDate, branchId |
| `ProjectMember` | Proje ↔ kullanıcı | projectId, userId |
| `Milestone` | Proje aşaması | projectId, title, dueDate, doneAt |
| `Task` | Görev | title, description, status, priority, dueDate, projectId, assigneeId, createdById |
| `DailyReport` | Günlük rapor | userId, date, content, status (`SUBMITTED`/`APPROVED`/`CHANGES_REQUESTED`) |
| `ReportLink` | Rapor ↔ proje/görev | reportId, projectId?, taskId? |
| `Attachment` | Dosya | ownerId, kind (`IMAGE`/`VIDEO`/`FILE`), path, size, mime, reportId?/taskId?/commentId? |
| `Comment` | Yorum | authorId, body, reportId?/taskId? |
| `Reaction` | Tepki | userId, type, reportId?/commentId? |
| `Notification` | Bildirim | userId, type, title, link, readAt |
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
```

## Depolama

- Dosyalar diskte: `UPLOAD_DIR/<yıl>/<ay>/<uuid>.<uzantı>`
- Veritabanında yalnızca yol, boyut ve tür tutulur.
- Limitler (`Setting`): `storage.maxFileMB`, `storage.maxVideoMB`, `storage.quotaGB`.
