# 005. Certificado intermediário para o download do INEP

Aceita em 25/11/2026.

## Contexto

O download dos arquivos do INEP pelo Python falhava com
`SSLCertVerificationError: unable to get local issuer certificate`, embora o
mesmo endereço abrisse no navegador e no `curl` do Windows.

Com `openssl s_client`, vi que o servidor `download.inep.gov.br` envia só o
próprio certificado, sem o intermediário da autoridade que o emitiu
(`RNP ICPEdu GR46 OV TLS CA 2025`). Navegadores e o Windows buscam o
intermediário sozinhos, pelo endereço indicado no certificado; o Python e o
OpenSSL dos containers Linux não buscam.

## Decisão

O certificado intermediário fica no repositório
(`backend/certs/rnp-icpedu-gr46-ov-tls-ca-2025.pem`), baixado do endereço
oficial indicado no campo *Authority Information Access* do certificado do
INEP e com a impressão digital SHA-256 registrada no
[README da pasta](../../backend/certs/README.md). As requisições usam as
autoridades padrão do `certifi` mais esse intermediário, e a verificação de
HTTPS continua ativa.

## Por quê

O intermediário é assinado por uma raiz que já é confiável (GlobalSign Root
R46), então somá-lo à lista não amplia a confiança além do que o navegador já
aceita. E a solução funciona igual no Windows e em containers Linux.

## Alternativas

- `verify=False`: resolve, mas aceita qualquer certificado, inclusive o de um
  servidor falso no caminho. Descartada.
- Biblioteca `truststore`, que usa os certificados do sistema: funciona no
  Windows, mas não em containers Linux.
- Baixar com `curl`: contornaria o problema só no Windows e espalharia o
  download por ferramentas diferentes.

## Consequências

Se o INEP trocar de certificado e a nova cadeia usar outro intermediário, o
download volta a falhar com a mesma mensagem. O README da pasta `certs`
explica como obter o novo. O certificado atual vale até 19/11/2030.
