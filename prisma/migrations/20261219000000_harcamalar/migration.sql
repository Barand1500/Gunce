-- Harcamalar: şirket kartları, harcamalar (kartla / cepten), fiş fotoğrafları ve ay sonu kapanışı.
-- Tutarlar kuruş (INT). Kart numarası tutulmaz: yalnızca son 4 hane.

-- CreateTable
CREATE TABLE `company_card` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `last4` CHAR(4) NOT NULL,
    `color` VARCHAR(16) NOT NULL,
    `holderId` VARCHAR(36) NOT NULL,
    `branchId` VARCHAR(36) NOT NULL,
    `monthlyLimit` INTEGER NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `limitAlerts` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `company_card_holderId_idx`(`holderId`),
    INDEX `company_card_branchId_idx`(`branchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expense` (
    `id` VARCHAR(36) NOT NULL,
    `kind` VARCHAR(8) NOT NULL,
    `cardId` VARCHAR(36) NULL,
    `userId` VARCHAR(36) NOT NULL,
    `createdById` VARCHAR(36) NOT NULL,
    `amount` INTEGER NOT NULL,
    `date` VARCHAR(10) NOT NULL,
    `merchant` VARCHAR(120) NOT NULL,
    `category` VARCHAR(32) NOT NULL,
    `note` TEXT NULL,
    `receiptId` VARCHAR(36) NULL,
    `status` VARCHAR(12) NOT NULL,
    `decidedById` VARCHAR(36) NULL,
    `decidedAt` DATETIME(3) NULL,
    `decisionNote` VARCHAR(300) NULL,
    `paidById` VARCHAR(36) NULL,
    `paidAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `expense_date_idx`(`date`),
    INDEX `expense_userId_date_idx`(`userId`, `date`),
    INDEX `expense_cardId_date_idx`(`cardId`, `date`),
    INDEX `expense_kind_status_idx`(`kind`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expense_receipt` (
    `id` VARCHAR(36) NOT NULL,
    `mime` VARCHAR(32) NOT NULL,
    `size` INTEGER NOT NULL,
    `data` MEDIUMBLOB NOT NULL,
    `createdById` VARCHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expense_month` (
    `month` VARCHAR(7) NOT NULL,
    `closedAt` DATETIME(3) NULL,
    `closedById` VARCHAR(36) NULL,
    `reopenedAt` DATETIME(3) NULL,
    `reopenedById` VARCHAR(36) NULL,

    PRIMARY KEY (`month`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
