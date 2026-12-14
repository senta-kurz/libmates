/*
  Warnings:

  - Added the required column `consented_at` to the `users` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "users" ADD COLUMN     "consented_at" TIMESTAMP(3) NOT NULL;
