-- İzinler: izin dilekçeleri. Yıllık izin hakları setting tablosunda ("leaveAllowances").

-- CreateTable
CREATE TABLE `leave_request` (
    `id` VARCHAR(36) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `kind` VARCHAR(8) NOT NULL,
    `start` VARCHAR(10) NOT NULL,
    `end` VARCHAR(10) NOT NULL,
    `part` VARCHAR(4) NOT NULL,
    `halfDays` INTEGER NOT NULL,
    `note` VARCHAR(300) NULL,
    `status` VARCHAR(10) NOT NULL,
    `decidedById` VARCHAR(36) NULL,
    `decidedAt` DATETIME(3) NULL,
    `decisionNote` VARCHAR(300) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `leave_request_userId_start_idx`(`userId`, `start`),
    INDEX `leave_request_status_idx`(`status`),
    INDEX `leave_request_start_end_idx`(`start`, `end`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
