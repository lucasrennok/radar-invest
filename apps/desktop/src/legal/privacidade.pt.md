# Política de Privacidade

_Última atualização: 16 de dezembro de 2026_

O Radar Invest é um software de código aberto de **análise de investimentos**. Cada instalação (servidor) é mantida por uma pessoa ou empresa, aqui chamada de **operador**, que é a controladora dos seus dados nos termos da Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD).

**Contato do operador desta instalação:** {{contato}}

## 1. Quais dados coletamos

- **Conta:** nome, e-mail e senha. A senha nunca é guardada: só um resumo irreversível (hash Argon2id).
- **O que você cadastra:** favoritos, notas pessoais (guardadas **cifradas**), carteira (ativos, quantidades e preços), alertas, notificações e preferências.
- **Aparelhos:** para enviar notificações ao celular, guardamos o token de push (cifrado) e o nome do aparelho.
- **Registros técnicos:** eventos de segurança (login, troca de senha, exportação, exclusão) com data e um código derivado do IP, que não permite recuperar o IP. Os registros do servidor nunca contêm senhas nem tokens.

Não coletamos documentos, dados bancários, localização, contatos nem dados de navegação para publicidade.

## 2. Para que usamos

| Finalidade                                                                     | Base legal (LGPD, art. 7º)      |
| ------------------------------------------------------------------------------ | ------------------------------- |
| Criar e manter sua conta e prestar o serviço (carteira, alertas, notificações) | Execução de contrato (inciso V) |
| Segurança: impedir acesso indevido, força bruta e fraude                       | Legítimo interesse (inciso IX)  |
| Cumprir obrigações legais, quando houver                                       | Obrigação legal (inciso II)     |

**Não** vendemos dados, **não** fazemos publicidade, **não** traçamos perfil de investidor e **não** usamos seus dados para recomendar investimentos.

## 3. Com quem compartilhamos

Só com o necessário para o serviço funcionar:

- **Hospedagem do servidor** escolhida pelo operador, onde o banco de dados fica.
- **Expo (push para celular):** recebe o token do aparelho e o texto da notificação.
- **Provedores de dados de mercado (brapi.dev, Banco Central) e de notícias (RSS):** recebem apenas o **código do ativo** consultado, nunca seus dados pessoais.

## 4. Segurança

Conexão sempre por HTTPS, senha com Argon2id, notas e tokens cifrados com AES-256-GCM, sessões que expiram e são revogadas ao trocar a senha, bloqueio após tentativas erradas e testes de segurança automatizados. No app do computador, a sessão fica cifrada pelo próprio sistema operacional; na versão web, fica no armazenamento local do navegador até você sair ou usar "Dados deste navegador → Restaurar o app".

## 5. Por quanto tempo guardamos

- Dados da conta: enquanto ela existir.
- Notificações lidas: 90 dias (não lidas: 180 dias).
- Sessões vencidas ou encerradas: apagadas após 7 dias.
- Registros de segurança: 1 ano.
- Cópias de segurança (backup): até 14 dias depois da exclusão.

## 6. Seus direitos (LGPD, art. 18)

Você pode, a qualquer momento e direto pelo app, em **Configurações**:

- **Acessar e levar seus dados:** "Exportar meus dados" gera um arquivo com tudo.
- **Corrigir:** alterar preferências e senha.
- **Apagar seus dados** mantendo a conta, ou **excluir a conta** com todos os dados.

Para outros pedidos (informações sobre compartilhamento, revisão, reclamações), fale com o operador pelo contato acima. Você também pode procurar a Autoridade Nacional de Proteção de Dados (ANPD).

## 7. Menores de idade

O serviço é destinado a maiores de 18 anos.

## 8. Mudanças nesta política

Se esta política mudar, avisaremos pelo app antes de a mudança valer.
