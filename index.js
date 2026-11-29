import "dotenv/config"; // must run before anything reads process.env
import { app } from "./app.js";
import connectDb from "./Db/index.js";

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing from .env");
  process.exit(1);
}

const port = process.env.PORT || 8000;

connectDb()
  .then(() => {
    app.listen(port, () => {
      console.log(`⚙️ Server is running at port : ${port}`);
    });
  })
  .catch((err) => {
    console.error("Database connection failed:", err.message);
    if (/bad auth|authentication failed/i.test(err.message)) {
      console.error(
        "→ The username/password in MONGODB_URI doesn't match your Atlas database user.\n" +
          "  Fix: Atlas → Database Access → Edit user → Edit Password, then put the new\n" +
          "  password in MONGODB_URI (URL-encode special characters like @ : / # %)."
      );
    } else if (/ECONNREFUSED|ENOTFOUND|querySrv|timed out/i.test(err.message)) {
      console.error(
        "→ Can't reach MongoDB. Check MONGODB_URI and, for Atlas, that Network Access\n" +
          "  allows your IP (or 0.0.0.0/0)."
      );
    }
    process.exit(1);
  });
