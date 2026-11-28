import { Sequelize } from "sequelize";
import { databaseName } from "../constant.js";

/*
 * SQL connection via Sequelize. Configure in .env:
 *   DB_DIALECT=mysql        (or mssql for Microsoft SQL Server)
 *   DB_HOST=localhost
 *   DB_PORT=3306            (1433 for SQL Server)
 *   DB_USER=root            (sa for SQL Server)
 *   DB_PASSWORD=...
 *   DB_NAME=resume_builder
 */
const settings = () => {
  const dialect = (process.env.DB_DIALECT || "mysql").toLowerCase();
  if (!["mysql", "mssql"].includes(dialect)) {
    throw new Error(`Unsupported DB_DIALECT "${dialect}" (use mysql or mssql)`);
  }
  return {
    dialect,
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || (dialect === "mssql" ? 1433 : 3306),
    username: process.env.DB_USER || (dialect === "mssql" ? "sa" : "root"),
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || databaseName,
  };
};

const dialectOptions = (dialect) =>
  dialect === "mssql"
    ? {
        options: {
          encrypt: process.env.DB_ENCRYPT === "true",
          trustServerCertificate: true, // local dev instances use self-signed certs
        },
      }
    : {};

const cfg = settings();

export const sequelize = new Sequelize(cfg.database, cfg.username, cfg.password, {
  host: cfg.host,
  port: cfg.port,
  dialect: cfg.dialect,
  dialectOptions: dialectOptions(cfg.dialect),
  logging: process.env.DB_LOGGING === "true" ? console.log : false,
  define: { underscored: true },
  pool: { max: 10, min: 0, idle: 10000 },
});

/** Create the database if it doesn't exist yet. */
const ensureDatabase = async () => {
  const admin = new Sequelize(
    cfg.dialect === "mssql" ? "master" : "",
    cfg.username,
    cfg.password,
    {
      host: cfg.host,
      port: cfg.port,
      dialect: cfg.dialect,
      dialectOptions: dialectOptions(cfg.dialect),
      logging: false,
    }
  );
  try {
    if (cfg.dialect === "mysql") {
      const name = cfg.database.replace(/`/g, "``");
      await admin.query(
        `CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } else {
      const name = cfg.database.replace(/]/g, "]]");
      await admin.query(
        `IF DB_ID(N'${cfg.database.replace(/'/g, "''")}') IS NULL CREATE DATABASE [${name}]`
      );
    }
  } finally {
    await admin.close();
  }
};

/** Add columns introduced after a table was first created. Safe to run every start. */
const addLateColumns = async (columns) => {
  const qi = sequelize.getQueryInterface();
  const described = new Map();
  for (const [Model, attr, spec] of columns) {
    const table = Model.getTableName();
    const key = typeof table === "string" ? table : table.tableName;
    if (!described.has(key)) described.set(key, await qi.describeTable(table));
    const field = Model.rawAttributes[attr].field || attr;
    if (!described.get(key)[field]) {
      await qi.addColumn(table, field, spec);
      console.log(`Added column ${key}.${field}`);
    }
  }
};

const connectDb = async () => {
  if (!cfg.password) {
    throw new Error(
      `DB_PASSWORD is empty in .env — set it to your ${
        cfg.dialect === "mssql" ? "SQL Server" : "MySQL"
      } password for user "${cfg.username}"`
    );
  }

  await ensureDatabase();
  await sequelize.authenticate();

  // Register models + associations, then create any missing tables.
  const { LATE_COLUMNS } = await import("../models/index.js");
  await sequelize.sync();
  await addLateColumns(LATE_COLUMNS);

  console.log(
    `${cfg.dialect === "mssql" ? "SQL Server" : "MySQL"} connected (${cfg.host}:${cfg.port}/${cfg.database}), tables ready`
  );
};

export default connectDb;
