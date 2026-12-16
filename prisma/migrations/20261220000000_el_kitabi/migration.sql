-- El kitabı: bölümler, sayfalar (son hâl), sürümler (geçmiş), okumalar (fosfor) ve "okudum" imzaları.
-- Hazır iskelet uygulama ilk açıldığında bir kez yazılır (setting: handbookSeeded).

-- CreateTable
CREATE TABLE `handbook_section` (
    `id` VARCHAR(64) NOT NULL,
    `title` VARCHAR(40) NOT NULL,
    `emoji` VARCHAR(16) NOT NULL,
    `order` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `handbook_page` (
    `id` VARCHAR(64) NOT NULL,
    `sectionId` VARCHAR(64) NOT NULL,
    `title` VARCHAR(80) NOT NULL,
    `order` INTEGER NOT NULL,
    `body` MEDIUMTEXT NOT NULL,
    `version` INTEGER NOT NULL,
    `ownerId` VARCHAR(36) NULL,
    `required` BOOLEAN NOT NULL DEFAULT false,
    `signEpoch` INTEGER NOT NULL DEFAULT 1,
    `onboarding` BOOLEAN NOT NULL DEFAULT false,
    `onboardingOrder` INTEGER NOT NULL DEFAULT 0,
    `reviewedAt` DATETIME(3) NOT NULL,
    `reviewedById` VARCHAR(36) NULL,
    `staleNotifiedAt` DATETIME(3) NULL,
    `refs` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdById` VARCHAR(36) NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,
    `updatedById` VARCHAR(36) NOT NULL,
    `archived` BOOLEAN NOT NULL DEFAULT false,

    INDEX `handbook_page_sectionId_idx`(`sectionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `handbook_version` (
    `id` VARCHAR(36) NOT NULL,
    `pageId` VARCHAR(64) NOT NULL,
    `n` INTEGER NOT NULL,
    `title` VARCHAR(80) NOT NULL,
    `body` MEDIUMTEXT NOT NULL,
    `note` VARCHAR(140) NULL,
    `kind` VARCHAR(12) NOT NULL,
    `important` BOOLEAN NOT NULL DEFAULT false,
    `authorId` VARCHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `handbook_version_createdAt_idx`(`createdAt`),
    UNIQUE INDEX `handbook_version_pageId_n_key`(`pageId`, `n`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `handbook_read` (
    `pageId` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `version` INTEGER NOT NULL,
    `at` DATETIME(3) NOT NULL,

    INDEX `handbook_read_userId_idx`(`userId`),
    PRIMARY KEY (`pageId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `handbook_signature` (
    `pageId` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `epoch` INTEGER NOT NULL,
    `at` DATETIME(3) NOT NULL,

    INDEX `handbook_signature_userId_idx`(`userId`),
    PRIMARY KEY (`pageId`, `userId`, `epoch`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
