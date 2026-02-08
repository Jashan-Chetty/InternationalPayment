import express from "express";
import { connect } from "./db/db.js";
import user from "./auth/user.js";
import helmet from "helmet";
import cors from "cors";
import transactionRoutes from "./models/transaction.js";
import staff from "./auth/staff.js";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";
import csurf from "csurf";
import { createHttpsServer, forceHttps } from "./middleware/https.js";

const app = express();
const PORT = 5400;

// https://expressjs.com/en/advanced/best-practice-security.html
// Protects against common web vulnerabilities
app.use(helmet());

app.use(
  helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  })
);

app.use(
  helmet.hsts({
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  })
);

app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());


// Enable CORS for your frontend running on HTTPS
app.use(
  cors({
    origin: "https://localhost:5173",
    methods: ["GET", "POST", "PATCH"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token", "Authorization"],
    credentials: true,
  })
);

app.set("trust proxy", false);
app.use(forceHttps);

app.use(rateLimit({windowMs: 15*60*1000, max: 100}));

if (process.env.NODE_ENV === "production") {
  const csrfProtection = csurf({
    cookie: { key: "XSRF-TOKEN", sameSite: "strict", secure: true }
  });

  app.use(csrfProtection);

  app.get("/csrf-token", (req, res) => {
    res.cookie("XSRF-TOKEN", req.csrfToken(), {
      sameSite: "strict",
      secure: true,
      httpOnly: false,
    });
    res.json({ ok: true });
  });

  console.log("CSRF protection will be enabled for a production environment");
} else {
  app.get("/csrf-token", (_, res) => {
    res.json({ ok: true, csrf: "disabled" });
  });
  console.warn("CSRF protection will be disabled for a local environment");
}


app.use(user);
app.use(transactionRoutes);
app.use(staff);


connect();
// HTTPS certificate (mkcert)
// const server = https.createServer(
//   {
//     key: fs.readFileSync("keys/localhost+1-key.pem"),
//     cert: fs.readFileSync("keys/localhost+1.pem"),
//   },
//   app
// );
const server = createHttpsServer(app);

server.listen(PORT, () => {
  console.log(`✅ Server started on port ${PORT}`);
});
