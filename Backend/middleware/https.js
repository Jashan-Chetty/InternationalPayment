import https from "https";
import fs from "fs";
import http from "http";

export function forceHttps(req, res, next) {
  if (req.secure) return next();
  const host = req.headers.host.replace(/:\d+$/, ":5400"); 
  return res.redirect(301, `https://${host}${req.url}`);
}


export function createHttpsServer(app) {
  const key = fs.readFileSync("keys/localhost+1-key.pem");
  const cert = fs.readFileSync("keys/localhost+1.pem");

  http.createServer((req, res) => {
    const host = req.headers.host.replace(/:\d+$/, ":5400");
    res.writeHead(301, { Location: `https://${host}${req.url}` });
    res.end();
  }).listen(301);

  return https.createServer({ key, cert }, app);
}

