# Certificados

## `rnp-icpedu-gr46-ov-tls-ca-2025.pem`

Certificado **intermediário** da autoridade que emitiu o certificado HTTPS de
`download.inep.gov.br`.

**Por que ele está aqui:** o servidor do INEP envia apenas o próprio
certificado, sem o intermediário. Navegadores e o Windows buscam o
intermediário automaticamente; o Python (e o OpenSSL dentro de containers
Linux) não, e o download falha com `CERTIFICATE_VERIFY_FAILED`.

**Como é usado:** o certificado é **somado** à lista padrão de autoridades
confiáveis (`certifi`). A verificação de HTTPS continua ativa: o intermediário
só é aceito porque é assinado por uma raiz já confiável (GlobalSign Root R46).

| Campo | Valor |
|---|---|
| Titular | `C=BR, O=REDE NACIONAL DE ENSINO E PESQUISA - RNP, CN=RNP ICPEdu GR46 OV TLS CA 2025` |
| Emissor | `C=BE, O=GlobalSign nv-sa, CN=GlobalSign Root R46` |
| Validade | 19/11/2025 a 19/11/2030 |
| SHA-256 | `E1:07:47:D4:DA:7B:AB:09:CB:A9:95:2F:01:9D:35:34:CB:9F:BA:07:0B:F1:3D:87:91:B1:69:9C:D2:FF:59:DD` |
| Origem | `http://secure.globalsign.com/cacert/rnpicpedugr46ovtlsca2025.crt` (endereço indicado no próprio certificado do INEP, campo *Authority Information Access*) |

Se o INEP trocar de certificado, baixe o novo intermediário pelo endereço
indicado no campo *Authority Information Access* do certificado do servidor:

```bash
echo | openssl s_client -connect download.inep.gov.br:443 -servername download.inep.gov.br 2>/dev/null \
  | openssl x509 -noout -ext authorityInfoAccess
```
