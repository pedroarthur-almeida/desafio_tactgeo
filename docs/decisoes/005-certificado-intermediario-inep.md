# ADR 005: Certificado intermediário do INEP

Status: aceita · 25/11/2026

## Contexto

O download de `download.inep.gov.br` pelo Python falha com
`SSLCertVerificationError: unable to get local issuer certificate`. O
servidor envia só o próprio certificado, sem o intermediário
`RNP ICPEdu GR46 OV TLS CA 2025`. Navegadores e o Windows buscam o
intermediário pelo endereço do campo *Authority Information Access*; o Python
e o OpenSSL de containers Linux não buscam.

## Decisão

- O intermediário fica em
  `backend/certs/rnp-icpedu-gr46-ov-tls-ca-2025.pem`, obtido do endereço
  oficial, com a impressão digital SHA-256 registrada no
  [README da pasta](../../backend/certs/README.md).
- As requisições usam as autoridades do `certifi` mais esse intermediário.
- A verificação de HTTPS continua ativa.

## Justificativa

- O intermediário é assinado por uma raiz já confiável (GlobalSign Root R46);
  a cadeia de confiança é a mesma aceita pelos navegadores.
- Funciona igual no Windows e em containers Linux.

## Alternativas descartadas

- `verify=False`: aceita qualquer certificado.
- `truststore`: usa o repositório do sistema; não resolve em containers
  Linux.
- Download via `curl`: resolve só no Windows.

## Consequências

- Se o INEP trocar a cadeia de certificados, o download volta a falhar. O
  procedimento de atualização está no README de `backend/certs/`.
- Validade do certificado atual: 19/11/2030.
