# ADR 005 – Certificado intermediário para o download do INEP

**Status:** aceita · **Etapa:** 2

## Contexto

O download dos arquivos do INEP pelo Python falhou com
`SSLCertVerificationError: unable to get local issuer certificate`.
O mesmo endereço funcionava pelo navegador e pelo `curl` do Windows.

A investigação com `openssl s_client` mostrou que o servidor
`download.inep.gov.br` envia **apenas o próprio certificado**, sem o
certificado **intermediário** da autoridade que o emitiu
(`RNP ICPEdu GR46 OV TLS CA 2025`). Navegadores e o Windows buscam o
intermediário automaticamente, pelo endereço indicado no próprio certificado;
o Python e o OpenSSL dos containers Linux não buscam.

## Decisão

- Guardar o certificado intermediário no repositório
  (`backend/certs/rnp-icpedu-gr46-ov-tls-ca-2025.pem`), obtido do endereço
  oficial indicado no campo *Authority Information Access* do certificado do
  INEP, com a impressão digital SHA-256 registrada no
  [README da pasta](../../backend/certs/README.md).
- Nas requisições HTTP, usar um conjunto de autoridades formado pelas
  **autoridades padrão (`certifi`) mais esse intermediário**.
- **Manter a verificação de HTTPS ativa.**

## Motivos

- O intermediário é assinado por uma raiz já confiável (GlobalSign Root R46);
  somá-lo à lista não amplia a confiança além do que o navegador já aceita.
- A solução funciona igual no Windows e em containers Linux.

## Alternativas consideradas

- **Desligar a verificação (`verify=False`):** resolve, mas aceita qualquer
  certificado, inclusive de um servidor falso no caminho. Descartada.
- **Biblioteca `truststore`** (usa o repositório de certificados do sistema):
  funciona no Windows, mas não em containers Linux, que não buscam o
  intermediário.
- **Baixar com `curl` em vez de Python:** contornaria o problema só no Windows
  e espalharia a lógica de download por ferramentas diferentes.

## Consequências

- Se o INEP trocar de certificado e a nova cadeia usar outro intermediário, o
  download volta a falhar com a mesma mensagem. O README da pasta `certs`
  explica como obter o novo intermediário.
- O certificado atual vale até 19/11/2030.
