-- Anketler: koşullu sorular (JSON), yanıtlar ve "kim yanıtladı" listesi.
-- İsimsiz ankette survey_response.userId NULL kalır; kimin yanıtladığı yalnızca survey_respondent'ta durur.

-- CreateTable
CREATE TABLE `survey` (
    `id` VARCHAR(36) NOT NULL,
    `authorId` VARCHAR(36) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `intro` VARCHAR(400) NULL,
    `audience` JSON NOT NULL,
    `anonymous` BOOLEAN NOT NULL DEFAULT false,
    `showResults` BOOLEAN NOT NULL DEFAULT true,
    `closesOn` VARCHAR(10) NULL,
    `status` VARCHAR(8) NOT NULL,
    `questions` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `sentAt` DATETIME(3) NULL,
    `closedAt` DATETIME(3) NULL,
    `remindedAt` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `survey_authorId_idx`(`authorId`),
    INDEX `survey_status_closesOn_idx`(`status`, `closesOn`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `survey_response` (
    `id` VARCHAR(36) NOT NULL,
    `surveyId` VARCHAR(36) NOT NULL,
    `userId` VARCHAR(36) NULL,
    `answers` JSON NOT NULL,
    `path` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `survey_response_surveyId_idx`(`surveyId`),
    UNIQUE INDEX `survey_response_surveyId_userId_key`(`surveyId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `survey_respondent` (
    `surveyId` VARCHAR(36) NOT NULL,
    `userId` VARCHAR(36) NOT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `survey_respondent_userId_idx`(`userId`),
    PRIMARY KEY (`surveyId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `survey_response` ADD CONSTRAINT `survey_response_surveyId_fkey` FOREIGN KEY (`surveyId`) REFERENCES `survey`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `survey_respondent` ADD CONSTRAINT `survey_respondent_surveyId_fkey` FOREIGN KEY (`surveyId`) REFERENCES `survey`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
