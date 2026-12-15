-- Takvim: kişisel notlar, şirket etkinlikleri ve toplantılar

-- CreateTable
CREATE TABLE `calendar_event` (
    `id` VARCHAR(36) NOT NULL,
    `kind` VARCHAR(12) NOT NULL,
    `audience` VARCHAR(12) NOT NULL,
    `branchId` VARCHAR(36) NULL,
    `peopleIds` JSON NULL,
    `createdById` VARCHAR(36) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `note` TEXT NULL,
    `start` VARCHAR(32) NOT NULL,
    `end` VARCHAR(32) NULL,
    `allDay` BOOLEAN NOT NULL DEFAULT false,
    `color` VARCHAR(16) NOT NULL,
    `remindAt` DATETIME(3) NULL,
    `remindedFor` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `calendar_event_createdById_idx`(`createdById`),
    INDEX `calendar_event_audience_start_idx`(`audience`, `start`),
    INDEX `calendar_event_remindAt_idx`(`remindAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
