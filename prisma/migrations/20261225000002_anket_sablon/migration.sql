-- Şirketin kendi anket şablonları (patron kaydeder, herkes kullanır).

-- CreateTable
CREATE TABLE `survey_template` (
    `id` VARCHAR(36) NOT NULL,
    `authorId` VARCHAR(36) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `line` VARCHAR(160) NULL,
    `intro` VARCHAR(400) NULL,
    `anonymous` BOOLEAN NOT NULL DEFAULT false,
    `questions` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `survey_template_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
