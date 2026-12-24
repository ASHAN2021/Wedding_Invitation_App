-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('SUPER_ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "WeddingRole" AS ENUM ('ADMIN', 'VIEWER');

-- CreateEnum
CREATE TYPE "WeddingStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "Side" AS ENUM ('BRIDE', 'GROOM', 'BOTH');

-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('NOT_SENT', 'SENT', 'OPENED');

-- CreateEnum
CREATE TYPE "RsvpStatus" AS ENUM ('NO_REPLY', 'ATTENDING', 'NOT_ATTENDING', 'MAYBE');

-- CreateEnum
CREATE TYPE "Lang" AS ENUM ('EN', 'SI', 'TA');

-- CreateEnum
CREATE TYPE "PhotoType" AS ENUM ('MAIN', 'COVER', 'GALLERY');

-- CreateEnum
CREATE TYPE "QuestionType" AS ENUM ('TEXT', 'SINGLE_CHOICE', 'YES_NO');

-- CreateEnum
CREATE TYPE "MessageKind" AS ENUM ('INVITE', 'REMINDER', 'UPDATE');

-- CreateEnum
CREATE TYPE "MessageChannel" AS ENUM ('WHATSAPP_LINK', 'WHATSAPP_API', 'COPY');

-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED');

-- CreateEnum
CREATE TYPE "GuestSource" AS ENUM ('ADMIN', 'IMPORT', 'PUBLIC');

-- CreateEnum
CREATE TYPE "ChangedBy" AS ENUM ('GUEST', 'ADMIN');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeddingMember" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "role" "WeddingRole" NOT NULL DEFAULT 'ADMIN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeddingMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Wedding" (
    "id" TEXT NOT NULL,
    "weddingCode" TEXT NOT NULL,
    "customSlug" TEXT,
    "status" "WeddingStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "brideFullName" TEXT NOT NULL,
    "groomFullName" TEXT NOT NULL,
    "brideShortName" TEXT NOT NULL,
    "groomShortName" TEXT NOT NULL,
    "sealInitials" TEXT NOT NULL,
    "bridePhone" TEXT,
    "groomPhone" TEXT,
    "showBridePhone" BOOLEAN NOT NULL DEFAULT true,
    "showGroomPhone" BOOLEAN NOT NULL DEFAULT true,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3),
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Colombo',
    "scheduleChangedAt" TIMESTAMP(3),
    "venueName" TEXT,
    "hallName" TEXT,
    "address" TEXT,
    "mapsUrl" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "dressCode" TEXT,
    "themeKey" TEXT NOT NULL DEFAULT 'ivory-gold',
    "accentColor" TEXT,
    "sectionsEnabled" JSONB NOT NULL,
    "musicEnabled" BOOLEAN NOT NULL DEFAULT true,
    "musicTrackKey" TEXT,
    "musicFileUrl" TEXT,
    "musicStartSec" INTEGER NOT NULL DEFAULT 0,
    "musicVolume" DOUBLE PRECISION NOT NULL DEFAULT 0.6,
    "defaultLang" "Lang" NOT NULL DEFAULT 'EN',
    "enabledLangs" "Lang"[] DEFAULT ARRAY['EN']::"Lang"[],
    "rsvpDeadline" TIMESTAMP(3),
    "allowMaybe" BOOLEAN NOT NULL DEFAULT true,
    "defaultMaxSeats" INTEGER NOT NULL DEFAULT 2,
    "allowPublicRsvp" BOOLEAN NOT NULL DEFAULT false,
    "mealOptions" JSONB,
    "askMeal" BOOLEAN NOT NULL DEFAULT false,
    "askDietary" BOOLEAN NOT NULL DEFAULT false,
    "askWishes" BOOLEAN NOT NULL DEFAULT true,
    "showWishesWall" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Wedding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeddingText" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "lang" "Lang" NOT NULL,
    "welcomeText" TEXT,
    "invitationText" TEXT,
    "parentsBlessing" TEXT,
    "brideParents" TEXT,
    "groomParents" TEXT,
    "closingNote" TEXT,
    "rsvpIntro" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeddingText_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPoruwa" BOOLEAN NOT NULL DEFAULT false,
    "icon" TEXT NOT NULL DEFAULT 'rings',
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3),
    "place" TEXT,
    "titles" JSONB NOT NULL,
    "descriptions" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Photo" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "type" "PhotoType" NOT NULL,
    "url" TEXT NOT NULL,
    "storageKey" TEXT,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "blurDataUrl" TEXT,
    "caption" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Photo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Guest" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "guestCode" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "phoneE164" TEXT,
    "side" "Side" NOT NULL DEFAULT 'BOTH',
    "groupName" TEXT,
    "maxSeats" INTEGER NOT NULL DEFAULT 2,
    "lang" "Lang",
    "notes" TEXT,
    "source" "GuestSource" NOT NULL DEFAULT 'ADMIN',
    "inviteStatus" "InviteStatus" NOT NULL DEFAULT 'NOT_SENT',
    "sentAt" TIMESTAMP(3),
    "firstOpenedAt" TIMESTAMP(3),
    "lastOpenedAt" TIMESTAMP(3),
    "openCount" INTEGER NOT NULL DEFAULT 0,
    "rsvpStatus" "RsvpStatus" NOT NULL DEFAULT 'NO_REPLY',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Guest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rsvp" (
    "id" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "status" "RsvpStatus" NOT NULL,
    "peopleCount" INTEGER NOT NULL DEFAULT 0,
    "mealChoice" TEXT,
    "dietaryNotes" TEXT,
    "wishesMessage" TEXT,
    "wishesApproved" BOOLEAN NOT NULL DEFAULT false,
    "answers" JSONB,
    "changedBy" "ChangedBy" NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Rsvp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RsvpHistory" (
    "id" TEXT NOT NULL,
    "rsvpId" TEXT NOT NULL,
    "status" "RsvpStatus" NOT NULL,
    "peopleCount" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "changedBy" "ChangedBy" NOT NULL,
    "changedByUserId" TEXT,
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RsvpHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RsvpQuestion" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "type" "QuestionType" NOT NULL,
    "labels" JSONB NOT NULL,
    "options" JSONB,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RsvpQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageTemplate" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "kind" "MessageKind" NOT NULL,
    "lang" "Lang" NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessageTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageLog" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "kind" "MessageKind" NOT NULL,
    "channel" "MessageChannel" NOT NULL,
    "bodySnapshot" TEXT NOT NULL,
    "status" "MessageStatus",
    "providerMessageId" TEXT,
    "sentByUserId" TEXT,
    "undoneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MusicTrack" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "durationSec" INTEGER,
    "credit" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MusicTrack_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");

-- CreateIndex
CREATE INDEX "WeddingMember_weddingId_idx" ON "WeddingMember"("weddingId");

-- CreateIndex
CREATE UNIQUE INDEX "WeddingMember_userId_weddingId_key" ON "WeddingMember"("userId", "weddingId");

-- CreateIndex
CREATE UNIQUE INDEX "Wedding_weddingCode_key" ON "Wedding"("weddingCode");

-- CreateIndex
CREATE UNIQUE INDEX "Wedding_customSlug_key" ON "Wedding"("customSlug");

-- CreateIndex
CREATE INDEX "Wedding_status_idx" ON "Wedding"("status");

-- CreateIndex
CREATE INDEX "Wedding_createdById_idx" ON "Wedding"("createdById");

-- CreateIndex
CREATE INDEX "Wedding_updatedById_idx" ON "Wedding"("updatedById");

-- CreateIndex
CREATE UNIQUE INDEX "WeddingText_weddingId_lang_key" ON "WeddingText"("weddingId", "lang");

-- CreateIndex
CREATE INDEX "Event_weddingId_sortOrder_idx" ON "Event"("weddingId", "sortOrder");

-- CreateIndex
CREATE INDEX "Photo_weddingId_type_sortOrder_idx" ON "Photo"("weddingId", "type", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Guest_guestCode_key" ON "Guest"("guestCode");

-- CreateIndex
CREATE INDEX "Guest_weddingId_inviteStatus_idx" ON "Guest"("weddingId", "inviteStatus");

-- CreateIndex
CREATE INDEX "Guest_weddingId_rsvpStatus_idx" ON "Guest"("weddingId", "rsvpStatus");

-- CreateIndex
CREATE INDEX "Guest_weddingId_phoneE164_idx" ON "Guest"("weddingId", "phoneE164");

-- CreateIndex
CREATE INDEX "Guest_weddingId_deletedAt_idx" ON "Guest"("weddingId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Rsvp_guestId_key" ON "Rsvp"("guestId");

-- CreateIndex
CREATE INDEX "Rsvp_status_idx" ON "Rsvp"("status");

-- CreateIndex
CREATE INDEX "RsvpHistory_rsvpId_createdAt_idx" ON "RsvpHistory"("rsvpId", "createdAt");

-- CreateIndex
CREATE INDEX "RsvpHistory_changedByUserId_idx" ON "RsvpHistory"("changedByUserId");

-- CreateIndex
CREATE INDEX "RsvpQuestion_weddingId_sortOrder_idx" ON "RsvpQuestion"("weddingId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "MessageTemplate_weddingId_kind_lang_key" ON "MessageTemplate"("weddingId", "kind", "lang");

-- CreateIndex
CREATE INDEX "MessageLog_weddingId_createdAt_idx" ON "MessageLog"("weddingId", "createdAt");

-- CreateIndex
CREATE INDEX "MessageLog_guestId_idx" ON "MessageLog"("guestId");

-- CreateIndex
CREATE INDEX "MessageLog_sentByUserId_idx" ON "MessageLog"("sentByUserId");

-- CreateIndex
CREATE INDEX "MessageLog_providerMessageId_idx" ON "MessageLog"("providerMessageId");

-- CreateIndex
CREATE INDEX "ActivityLog_weddingId_createdAt_idx" ON "ActivityLog"("weddingId", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityLog_userId_idx" ON "ActivityLog"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "MusicTrack_key_key" ON "MusicTrack"("key");

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeddingMember" ADD CONSTRAINT "WeddingMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeddingMember" ADD CONSTRAINT "WeddingMember_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Wedding" ADD CONSTRAINT "Wedding_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Wedding" ADD CONSTRAINT "Wedding_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeddingText" ADD CONSTRAINT "WeddingText_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Guest" ADD CONSTRAINT "Guest_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rsvp" ADD CONSTRAINT "Rsvp_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RsvpHistory" ADD CONSTRAINT "RsvpHistory_rsvpId_fkey" FOREIGN KEY ("rsvpId") REFERENCES "Rsvp"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RsvpHistory" ADD CONSTRAINT "RsvpHistory_changedByUserId_fkey" FOREIGN KEY ("changedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RsvpQuestion" ADD CONSTRAINT "RsvpQuestion_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageTemplate" ADD CONSTRAINT "MessageTemplate_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageLog" ADD CONSTRAINT "MessageLog_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageLog" ADD CONSTRAINT "MessageLog_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "Guest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageLog" ADD CONSTRAINT "MessageLog_sentByUserId_fkey" FOREIGN KEY ("sentByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_weddingId_fkey" FOREIGN KEY ("weddingId") REFERENCES "Wedding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
