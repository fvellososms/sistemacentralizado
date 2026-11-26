-- Corrige a grafia da empresa cliente: "LSMG" -> "LMSG", inclusive nas cópias do nome em registros.
UPDATE "client_companies" SET "name" = 'LMSG'
WHERE "name" = 'LSMG' AND NOT EXISTS (SELECT 1 FROM "client_companies" WHERE "name" = 'LMSG');--> statement-breakpoint
UPDATE "workspace_tasks" SET "company" = 'LMSG' WHERE "company" = 'LSMG';--> statement-breakpoint
UPDATE "workspace_activities" SET "company" = 'LMSG' WHERE "company" = 'LSMG';--> statement-breakpoint
UPDATE "checklist_inspecoes" SET "empresa_cliente" = 'LMSG' WHERE "empresa_cliente" = 'LSMG';
