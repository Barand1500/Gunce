-- Profil: "Bana sorabilirsin" etiketleri, doğum günü (yılsız) ve iş yıldönümü — ikisi de isteğe bağlı.

-- AlterTable
ALTER TABLE `profile_setting` ADD COLUMN `tags` JSON NULL,
    ADD COLUMN `birthday` CHAR(5) NULL,
    ADD COLUMN `showBirthday` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `showAnniversary` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `user` ADD COLUMN `joinedAt` DATETIME(3) NULL;
