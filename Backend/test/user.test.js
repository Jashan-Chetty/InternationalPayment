import express from "express";
import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

jest.mock("../db/db.js", () => {
  const mockCollection = {
    findOne: jest.fn(),
    insertOne: jest.fn(),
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

import userRouter from "../auth/user.js";
import { client, __mockCollection } from "../db/db.js";

describe("User Router - Signup/Login", () => {
  let app;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use("/api", userRouter);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("returns 409 if ID already exists", async () => {
    __mockCollection.findOne.mockResolvedValue({ id: "123" });

    const res = await request(app)
      .post("/api/signup")
      .send({
        name: "John",
        surname: "Doe",
        username: "JohnDoe1",
        id: "1234567890123",
        accountNum: "123456789012",
        password: "Abcdef1!"
      });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe("ID already in use");
  });

  it("returns 201 on successful signup", async () => {
    __mockCollection.findOne.mockResolvedValue(null);
    bcrypt.hash.mockResolvedValue("hashedpass");
    __mockCollection.insertOne.mockResolvedValue({ insertedId: "abc123" });

    const res = await request(app)
      .post("/api/signup")
      .send({
        name: "John",
        surname: "Doe",
        username: "JohnDoe1",
        id: "1234567890123",
        accountNum: "123456789012",
        password: "Abcdef1!"
      });

    expect(res.status).toBe(201);
    expect(res.body.result).toMatch(/successfully signed up/);
  });

  it("returns 401 if user does not exist", async () => {
    __mockCollection.findOne.mockResolvedValue(null);

    const res = await request(app)
      .post("/api/login")
      .send({ username: "JohnDoe1", accountNum: "123456789012", password: "pass" });

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Incorrect credentials/);
  });

  it("returns 401 if password is invalid", async () => {
    __mockCollection.findOne.mockResolvedValue({
      username: "JohnDoe1",
      accountNum: "123456789012",
      password: "hashedpass",
    });
    bcrypt.compare.mockResolvedValue(false);

    const res = await request(app)
      .post("/api/login")
      .send({ username: "JohnDoe1", accountNum: "123456789012", password: "wrongpass" });

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Incorrect credentials/);
  });

  it("returns 200 and a token if credentials are correct", async () => {
    __mockCollection.findOne.mockResolvedValue({
      username: "JohnDoe1",
      accountNum: "123456789012",
      password: "hashedpass",
      role: "customer",
    });
    bcrypt.compare.mockResolvedValue(true);
    jwt.sign.mockReturnValue("mocked-jwt-token");

    const res = await request(app)
      .post("/api/login")
      .send({ username: "JohnDoe1", accountNum: "123456789012", password: "Abcdef1!" });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Welcome Back");
    expect(res.body.token).toBe("mocked-jwt-token");
  });

it("returns 500 if there is a server error during login", async () => {
    __mockCollection.findOne.mockRejectedValue(new Error("DB failure"));

    const res = await request(app)
      .post("/api/login")
      .send({ username: "JohnDoe1", accountNum: "123456789012", password: "Abcdef1!" });

    expect(res.status).toBe(401);

    expect(res.body.message).toBe("Failed Login Attempt. Please check your credentials");
});
});
