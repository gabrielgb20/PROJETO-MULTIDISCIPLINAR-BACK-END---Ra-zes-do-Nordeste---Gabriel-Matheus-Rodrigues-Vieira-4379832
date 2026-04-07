import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { router } from "./api/routes.js";
import { errorHandler } from "./api/middlewares/errorHandler.js";
import { openApiDocument } from "./api/swagger.js";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

app.use(
  "/docs",
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    customSiteTitle: "Raízes do Nordeste — API | Documentação Swagger",
    customCss: `
      .swagger-ui .topbar { display: none; }
      .swagger-ui .info { margin: 1.5rem 0 2rem; padding: 1.25rem 1.5rem; border-radius: 8px; border: 1px solid #e8e8e8; box-shadow: 0 1px 3px rgba(0,0,0,.06); }
      .swagger-ui .info .title { font-size: 1.75rem; letter-spacing: -0.02em; color: #1b4332; }
      .swagger-ui .info .description { font-size: 14px; line-height: 1.6; max-width: 52rem; }
      .swagger-ui .opblock-tag { font-size: 15px; border-bottom: 2px solid #2d6a4f; padding-bottom: 4px; }
    `,
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      filter: true,
      docExpansion: "list",
      tryItOutEnabled: true,
      syntaxHighlight: { activate: true, theme: "monokai" }
    }
  })
);
app.use(router);
app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`API rodando em http://localhost:${env.PORT}`);
  console.log(`Swagger em http://localhost:${env.PORT}/docs`);
});
