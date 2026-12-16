-- İki adımlı giriş (e-posta kodu) ve takvim aboneliği (.ics)

-- AlterTable
ALTER TABLE `user`
    ADD COLUMN `twoFactorAt` DATETIME(3) NULL,
    ADD COLUMN `calFeed` INTEGER NULL;
