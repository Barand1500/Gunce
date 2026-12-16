-- Profil vitrini: kişi ekip arkadaşlarına profilinde neyi gösterir (patron ve şube müdürü her zaman tam görür).

-- CreateTable
CREATE TABLE `profile_setting` (
    `userId` VARCHAR(36) NOT NULL,
    `bio` VARCHAR(120) NULL,
    `showIz` BOOLEAN NOT NULL DEFAULT false,
    `showProjects` BOOLEAN NOT NULL DEFAULT true,
    `showThanks` BOOLEAN NOT NULL DEFAULT true,
    `showPhone` BOOLEAN NOT NULL DEFAULT false,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
