import express from "express";
import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

jest.mock("../db/db.js", () => {
  const mockCollection = {
    findOne: jest.fn(),
  };
  return {
    client: {
      db: jest.fn(() => ({
        collection: () => mockCollection,
      })),
    },
    __mockCollection: mockCollection, 
  };
});

jest.mock("bcrypt");
jest.mock("jsonwebtoken");

import employeeRouter from "../auth/staff.js";
import { client, __mockCollection } from "../db/db.js";

describe("POST /employee-login", () => {
  let app;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use("/api", employeeRouter);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 if employee does not exist", async () => {
    __mockCollection.findOne.mockResolvedValue(null);

    const res = await request(app)
      .post("/api/employee-login")
      .send({ username: "john", employeeNumber: "123", password: "pass" });

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Incorrect credentials/);
  });

  it("returns 401 if password is invalid", async () => {
    __mockCollection.findOne.mockResolvedValue({
      username: "john",
      employeeNumber: "123",
      password: "hashedpass",
    });
    bcrypt.compare.mockResolvedValue(false);

    const res = await request(app)
      .post("/api/employee-login")
      .send({ username: "john", employeeNumber: "123", password: "wrongpass" });

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Incorrect credentials/);
  });

  it("returns 200 and a token if credentials are correct", async () => {
    __mockCollection.findOne.mockResolvedValue({
      username: "john",
      employeeNumber: "123",
      password: "hashedpass",
      role: "admin",
    });
    bcrypt.compare.mockResolvedValue(true);
    jwt.sign.mockReturnValue("mocked-jwt-token");

    const res = await request(app)
      .post("/api/employee-login")
      .send({ username: "john", employeeNumber: "123", password: "pass" });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Welcome back!");
    expect(res.body.token).toBe("mocked-jwt-token");
  });

  it("returns 500 if there is a server error", async () => {
    __mockCollection.findOne.mockRejectedValue(new Error("DB failure"));

    const res = await request(app)
      .post("/api/employee-login")
      .send({ username: "john", employeeNumber: "123", password: "pass" });

    expect(res.status).toBe(500);
    expect(res.body.message).toBe("Login failed due to server error.");
  });
});
