-- CreateTable
CREATE TABLE `Profile` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `fullName` VARCHAR(191) NOT NULL DEFAULT '',
    `headline` VARCHAR(191) NOT NULL DEFAULT '',
    `email` VARCHAR(191) NOT NULL DEFAULT '',
    `phone` VARCHAR(191) NOT NULL DEFAULT '',
    `location` VARCHAR(191) NOT NULL DEFAULT '',
    `linkedinUrl` VARCHAR(191) NOT NULL DEFAULT '',
    `githubUrl` VARCHAR(191) NOT NULL DEFAULT '',
    `portfolioUrl` VARCHAR(191) NOT NULL DEFAULT '',
    `summary` TEXT NOT NULL DEFAULT '',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Education` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `profileId` INTEGER NOT NULL,
    `institution` VARCHAR(191) NOT NULL,
    `degree` VARCHAR(191) NOT NULL,
    `major` VARCHAR(191) NOT NULL,
    `startYear` INTEGER NOT NULL,
    `graduationYear` INTEGER NOT NULL,
    `gpa` VARCHAR(191) NOT NULL DEFAULT '',

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Skill` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `profileId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `level` ENUM('DASAR', 'MENENGAH', 'MAHIR') NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Experience` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `profileId` INTEGER NOT NULL,
    `role` VARCHAR(191) NOT NULL,
    `company` VARCHAR(191) NOT NULL,
    `period` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Project` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `profileId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `techStack` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `url` VARCHAR(191) NOT NULL DEFAULT '',

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserSettings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `targetRoles` JSON NOT NULL,
    `preferredLocations` JSON NOT NULL,
    `workTypes` JSON NOT NULL,
    `minMatchScore` INTEGER NOT NULL DEFAULT 60,
    `documentLanguage` ENUM('ID', 'EN') NOT NULL DEFAULT 'ID',
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JobPosting` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `externalId` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `company` VARCHAR(191) NOT NULL,
    `location` VARCHAR(191) NOT NULL,
    `workType` ENUM('ONSITE', 'HYBRID', 'REMOTE') NOT NULL,
    `description` TEXT NOT NULL,
    `requirements` JSON NOT NULL,
    `salaryRange` VARCHAR(191) NULL,
    `applyMethod` ENUM('EMAIL', 'PORTAL') NOT NULL,
    `applyTarget` VARCHAR(500) NOT NULL,
    `subjectFormat` VARCHAR(255) NULL,
    `deadline` DATETIME(3) NULL,
    `postedAt` DATETIME(3) NULL,
    `source` ENUM('SEARCH', 'SCREENSHOT', 'MANUAL') NOT NULL,
    `matchScore` INTEGER NOT NULL DEFAULT 0,
    `matchReason` TEXT NOT NULL DEFAULT '',
    `matchedSkills` JSON NOT NULL,
    `missingSkills` JSON NOT NULL,
    `cardState` ENUM('ACTIVE', 'SAVED', 'SKIPPED') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `JobPosting_externalId_key`(`externalId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ScreenshotUpload` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `jobPostingId` INTEGER NULL,
    `originalName` VARCHAR(191) NOT NULL,
    `filePath` VARCHAR(191) NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `extractionStatus` ENUM('PENDING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `extractedData` JSON NULL,
    `confidenceMap` JSON NULL,
    `errorMessage` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Application` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `jobPostingId` INTEGER NOT NULL,
    `status` ENUM('DISIMPAN', 'DISIAPKAN', 'TERKIRIM', 'INTERVIEW', 'DITERIMA', 'DITOLAK') NOT NULL DEFAULT 'DISIMPAN',
    `appliedAt` DATETIME(3) NULL,
    `notes` TEXT NOT NULL DEFAULT '',
    `statusUpdatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Application_jobPostingId_key`(`jobPostingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AiSuggestion` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `jobPostingId` INTEGER NOT NULL,
    `targetDoc` ENUM('CV', 'COVER_LETTER') NOT NULL,
    `section` VARCHAR(191) NOT NULL,
    `beforeText` TEXT NOT NULL,
    `afterText` TEXT NOT NULL,
    `reason` TEXT NOT NULL,
    `decision` ENUM('PENDING', 'APPROVED', 'EDITED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `editedText` TEXT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JobDocument` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `jobPostingId` INTEGER NOT NULL,
    `cvMarkdown` LONGTEXT NOT NULL,
    `coverLetterMarkdown` LONGTEXT NOT NULL,
    `emailTo` VARCHAR(191) NOT NULL DEFAULT '',
    `emailSubject` VARCHAR(191) NOT NULL DEFAULT '',
    `emailBody` LONGTEXT NOT NULL,
    `cvPdfPath` VARCHAR(191) NULL,
    `coverLetterPdfPath` VARCHAR(191) NULL,
    `gmailDraftId` VARCHAR(191) NULL,
    `gmailDraftCreatedAt` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `JobDocument_jobPostingId_key`(`jobPostingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GmailConnection` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `email` VARCHAR(191) NULL,
    `encryptedAccessToken` TEXT NULL,
    `encryptedRefreshToken` TEXT NULL,
    `expiryDate` DATETIME(3) NULL,
    `scope` VARCHAR(191) NULL,
    `connectedAt` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SearchQuotaUsage` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `yearMonth` VARCHAR(7) NOT NULL,
    `usedCount` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `SearchQuotaUsage_yearMonth_key`(`yearMonth`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JobSearchCache` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cacheKey` VARCHAR(64) NOT NULL,
    `queryParams` JSON NOT NULL,
    `results` JSON NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `JobSearchCache_cacheKey_key`(`cacheKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Education` ADD CONSTRAINT `Education_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Skill` ADD CONSTRAINT `Skill_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Experience` ADD CONSTRAINT `Experience_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Project` ADD CONSTRAINT `Project_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `Profile`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ScreenshotUpload` ADD CONSTRAINT `ScreenshotUpload_jobPostingId_fkey` FOREIGN KEY (`jobPostingId`) REFERENCES `JobPosting`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Application` ADD CONSTRAINT `Application_jobPostingId_fkey` FOREIGN KEY (`jobPostingId`) REFERENCES `JobPosting`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AiSuggestion` ADD CONSTRAINT `AiSuggestion_jobPostingId_fkey` FOREIGN KEY (`jobPostingId`) REFERENCES `JobPosting`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JobDocument` ADD CONSTRAINT `JobDocument_jobPostingId_fkey` FOREIGN KEY (`jobPostingId`) REFERENCES `JobPosting`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
