/**
 * Create the bootstrap admin from env (ADMIN_BOOTSTRAP_EMAIL, ADMIN_BOOTSTRAP_PASSWORD).
 * An existing account is never overwritten: its password is changed only from the admin panel.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const email = (process.env.ADMIN_BOOTSTRAP_EMAIL || "").toLowerCase().trim();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD || "";
  const strong = password.length >= 12 && /[A-Za-z]/.test(password) && /\d/.test(password);
  if (!email) throw new Error("Set ADMIN_BOOTSTRAP_EMAIL");
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin exists, password left unchanged: ${existing.email}`);
  } else {
    if (!strong) {
      throw new Error("ADMIN_BOOTSTRAP_PASSWORD must be >=12 characters with letters and digits");
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await prisma.adminUser.create({ data: { email, passwordHash } });
    console.log(`Admin created: ${admin.email} (${admin.id})`);
  }

  const settings = await prisma.siteSettings.findUnique({ where: { id: "default" } });
  const defaultPhones = ["+998 90 952 29 99", "+998 90 914 34 42"];
  const defaultPriceFrom = "14500000";
  const defaultAddressRu = "г. Ташкент, Узбекистан";
  const defaultAddressUz = "Toshkent sh., Oʻzbekiston";
  const defaultTelegram = "https://t.me/+998909522999";
  if (!settings) {
    await prisma.siteSettings.create({
      data: {
        id: "default",
        phones: defaultPhones,
        email: "office@neyroport.uz",
        addressRu: defaultAddressRu,
        addressUz: defaultAddressUz,
        telegram: defaultTelegram,
        max: "",
        vk: "",
        youtube: "https://www.youtube.com/channel/UC4FEf5GFR-yHWuHOr5FGR3Q",
        priceFrom: defaultPriceFrom,
      },
    });
    console.log("Default SiteSettings created");
  } else {
    const legacyPhones = new Set(["+998 71 200 00 00", "+998 90 000 00 00"]);
    const needsPhoneUpdate =
      settings.phones.length > 0 &&
      settings.phones.every((p) => legacyPhones.has(p.trim()));
    const needsPriceUpdate = settings.priceFrom === "69900";
    const needsAddressUpdate =
      /адрес уточняется/i.test(settings.addressRu) ||
      /manzil menejerdan/i.test(settings.addressUz);
    const needsTelegramUpdate = /^https?:\/\/(www\.)?t\.me\/neyroport\/?$/i.test(
      settings.telegram.trim(),
    );
    const needsVkUpdate = /vk\.com\/neyroport/i.test(settings.vk);
    const needsMaxUpdate = /^https?:\/\/(www\.)?max\.ru\//i.test(settings.max.trim());
    if (
      needsPhoneUpdate ||
      needsPriceUpdate ||
      needsAddressUpdate ||
      needsTelegramUpdate ||
      needsVkUpdate ||
      needsMaxUpdate
    ) {
      await prisma.siteSettings.update({
        where: { id: "default" },
        data: {
          ...(needsPhoneUpdate ? { phones: defaultPhones } : {}),
          ...(needsPriceUpdate ? { priceFrom: defaultPriceFrom } : {}),
          ...(needsAddressUpdate
            ? { addressRu: defaultAddressRu, addressUz: defaultAddressUz }
            : {}),
          ...(needsTelegramUpdate ? { telegram: defaultTelegram } : {}),
          ...(needsVkUpdate ? { vk: "" } : {}),
          ...(needsMaxUpdate ? { max: "" } : {}),
        },
      });
      console.log("Placeholder/legacy SiteSettings updated to UZ defaults");
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
