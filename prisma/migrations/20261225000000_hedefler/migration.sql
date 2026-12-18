-- Hedefler: dönem hedefleri, anahtar sonuçlar ve güncellemeler (check-in).

-- CreateTable
CREATE TABLE `goal` (
    `id` VARCHAR(36) NOT NULL,
    `period` CHAR(7) NOT NULL,
    `title` VARCHAR(90) NOT NULL,
    `why` VARCHAR(200) NULL,
    `branchId` VARCHAR(36) NULL,
    `ownerId` VARCHAR(36) NOT NULL,
    `createdById` VARCHAR(36) NOT NULL,
    `celebratedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `goal_period_idx`(`period`),
    INDEX `goal_branchId_period_idx`(`branchId`, `period`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `goal_result` (
    `id` VARCHAR(36) NOT NULL,
    `goalId` VARCHAR(36) NOT NULL,
    `order` INTEGER NOT NULL,
    `title` VARCHAR(90) NOT NULL,
    `kind` VARCHAR(8) NOT NULL,
    `ownerId` VARCHAR(36) NULL,
    `projectId` VARCHAR(64) NULL,
    `start` DOUBLE NULL,
    `target` DOUBLE NULL,
    `current` DOUBLE NULL,
    `unit` VARCHAR(16) NULL,
    `done` BOOLEAN NOT NULL DEFAULT false,

    INDEX `goal_result_goalId_order_idx`(`goalId`, `order`),
    INDEX `goal_result_ownerId_idx`(`ownerId`),
    INDEX `goal_result_projectId_idx`(`projectId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `goal_checkin` (
    `id` VARCHAR(36) NOT NULL,
    `goalId` VARCHAR(36) NOT NULL,
    `resultId` VARCHAR(36) NULL,
    `userId` VARCHAR(36) NOT NULL,
    `value` DOUBLE NULL,
    `done` BOOLEAN NULL,
    `mood` VARCHAR(4) NOT NULL,
    `note` VARCHAR(280) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `goal_checkin_goalId_createdAt_idx`(`goalId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `goal_result` ADD CONSTRAINT `goal_result_goalId_fkey` FOREIGN KEY (`goalId`) REFERENCES `goal`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `goal_checkin` ADD CONSTRAINT `goal_checkin_goalId_fkey` FOREIGN KEY (`goalId`) REFERENCES `goal`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
