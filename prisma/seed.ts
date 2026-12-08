import { PrismaClient } from "@prisma/client";
import { hashPassword, hashToken } from "../src/lib/auth";
import { buildZipFromFiles, saveExtensionPackage } from "../src/lib/storage";
import { CATALOG_EXTENSIONS } from "./catalog-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Pulso Extensions Registry with real extensions & themes...");

  const user = await prisma.user.upsert({
    where: { username: "pulso-team" },
    update: { role: "ADMIN" },
    create: {
      username: "pulso-team",
      displayName: "Pulso Core Team",
      email: "team@pulso.dev",
      passwordHash: hashPassword("pulso-demo-pass"),
      role: "ADMIN",
    },
  });

  const demoRawToken = "pulso_pat_demo_local_dev_token_12345";
  await prisma.apiToken.upsert({
    where: { tokenHash: hashToken(demoRawToken) },
    update: {},
    create: {
      name: "Local Demo CLI Token",
      tokenPrefix: "pulso_pat_demo_l...",
      tokenHash: hashToken(demoRawToken),
      userId: user.id,
    },
  });

  for (const item of CATALOG_EXTENSIONS) {
    const extensionId = `${user.username}.${item.manifest.name}`;
    const zipBuffer = buildZipFromFiles(item.manifest, item.files);
    const stored = await saveExtensionPackage(extensionId, item.manifest.version, zipBuffer);

    await prisma.extension.upsert({
      where: { id: extensionId },
      update: {
        displayName: stored.manifest.displayName,
        description: stored.manifest.description,
        category: stored.manifest.category,
        tags: JSON.stringify(stored.manifest.tags),
        icon: stored.manifest.icon,
        latestVersion: stored.manifest.version,
        status: "APPROVED",
        verified: item.verified,
      },
      create: {
        id: extensionId,
        name: stored.manifest.name,
        displayName: stored.manifest.displayName,
        description: stored.manifest.description,
        category: stored.manifest.category,
        tags: JSON.stringify(stored.manifest.tags),
        license: stored.manifest.license,
        icon: stored.manifest.icon,
        latestVersion: stored.manifest.version,
        status: "APPROVED",
        downloads: item.downloads,
        verified: item.verified,
        publisherId: user.id,
      },
    });

    await prisma.extensionVersion.upsert({
      where: {
        extensionId_version: {
          extensionId,
          version: stored.manifest.version,
        },
      },
      update: {
        manifestJson: JSON.stringify(stored.manifest),
        readme: stored.readme,
        permissions: JSON.stringify(stored.manifest.permissions),
        contributes: JSON.stringify(stored.manifest.contributes),
        packagePath: stored.packagePath,
        packageSize: stored.packageSize,
        sha256: stored.sha256,
        status: "APPROVED",
        riskLevel: "LOW",
        riskScore: 0,
        securityReport: "[]",
        reviewedBy: user.username,
        reviewedAt: new Date(),
      },
      create: {
        extensionId,
        version: stored.manifest.version,
        engineVersion: stored.manifest.engines?.pulso ?? ">=0.1.0",
        main: stored.manifest.main,
        manifestJson: JSON.stringify(stored.manifest),
        readme: stored.readme,
        changelog: stored.changelog,
        permissions: JSON.stringify(stored.manifest.permissions),
        contributes: JSON.stringify(stored.manifest.contributes),
        packagePath: stored.packagePath,
        packageSize: stored.packageSize,
        sha256: stored.sha256,
        status: "APPROVED",
        riskLevel: "LOW",
        riskScore: 0,
        securityReport: "[]",
        reviewedBy: user.username,
        reviewedAt: new Date(),
        downloads: item.downloads,
      },
    });
  }

  console.log(
    `Seed complete! Loaded ${CATALOG_EXTENSIONS.length} verified extensions & themes.`
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
