CREATE TABLE "posicoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"ticker" text NOT NULL,
	"tipo" text DEFAULT 'acao' NOT NULL,
	"quantidade" double precision NOT NULL,
	"preco_medio" double precision NOT NULL,
	"dividend_yield" double precision,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "posicoes" ADD CONSTRAINT "posicoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "posicao_usuario_ticker_idx" ON "posicoes" USING btree ("usuario_id","ticker");