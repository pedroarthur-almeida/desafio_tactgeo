# Certificados

## `rnp-icpedu-gr46-ov-tls-ca-2025.pem`

Certificado intermediário da autoridade que emitiu o certificado HTTPS de
`download.inep.gov.br`.

O servidor do INEP envia só o próprio certificado, sem o intermediário.
Navegadores e o Windows buscam o intermediário sozinhos; o Python e o OpenSSL
dos containers Linux não, e o download falha com `CERTIFICATE_VERIFY_FAILED`.

O arquivo é somado à lista padrão de autoridades confiáveis (`certifi`). A
verificação de HTTPS continua ativa: o intermediário só é aceito porque é
assinado por uma raiz já confiável (GlobalSign Root R46). Decisão no
[ADR 005](../../docs/decisoes/005-certificado-intermediario-inep.md).

| Campo | Valor |
|---|---|
| Titular | `C=BR, O=REDE NACIONAL DE ENSINO E PESQUISA - RNP, CN=RNP ICPEdu GR46 OV TLS CA 2025` |
| Emissor | `C=BE, O=GlobalSign nv-sa, CN=GlobalSign Root R46` |
| Validade | 19/11/2025 a 19/11/2030 |
| SHA-256 | `E1:07:47:D4:DA:7B:AB:09:CB:A9:95:2F:01:9D:35:34:CB:9F:BA:07:0B:F1:3D:87:91:B1:69:9C:D2:FF:59:DD` |
| Origem | `http://secure.globalsign.com/cacert/rnpicpedugr46ovtlsca2025.crt`, endereço do campo *Authority Information Access* do certificado do INEP |

## Se o INEP trocar de certificado

Baixe o novo intermediário pelo endereço do campo *Authority Information
Access* do certificado do servidor:

```bash
echo | openssl s_client -connect download.inep.gov.br:443 -servername download.inep.gov.br 2>/dev/null \
  | openssl x509 -noout -ext authorityInfoAccess
```
