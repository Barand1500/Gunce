-- Rapor beğenileri: Akış'taki kalp. Kişi başına rapor başına bir satır.

-- CreateTable
CREATE TABLE `report_like` (
    `reportId` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `report_like_userId_idx`(`userId`),
    PRIMARY KEY (`reportId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
