from pathlib import Path
import hashlib
import secrets
from getpass import getpass
import json

base = Path(__file__).resolve().parent / 'firmware' / 'LSAMicroCLP'
wifi, users = base / 'rede_privada.h', base / 'inicial.h'
if wifi.exists() or users.exists():
    raise SystemExit('Configuração local existente. Nenhum arquivo foi alterado.')

ssid = input('SSID da rede Wi-Fi: ')
password = getpass('Senha do Wi-Fi: ')
if not 1 <= len(ssid.encode()) <= 32 or not 8 <= len(password.encode()) <= 63:
    raise SystemExit('Confira o SSID e a senha Wi-Fi (8 a 63 bytes).')

def array(data):
    return '{' + ','.join(map(str, data)) + '}'

rows = []
for role in ('admin', 'operador', 'monitor'):
    pw = getpass(f'Senha inicial de {role} (12 a 128 bytes): ')
    if not 12 <= len(pw.encode()) <= 128 or pw != getpass('Confirmar senha: '):
        raise SystemExit('Tamanho inválido ou senhas diferentes.')
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac('sha256', pw.encode(), salt, 15000, 32)
    rows.append('{' + array(salt) + ',' + array(digest) + '}')

with users.open('x', encoding='utf-8') as f:
    f.write('static const Credential bootstrap[]={' + ','.join(rows) + '};\n')
with wifi.open('x', encoding='utf-8') as f:
    for name, value in [('WIFI_SSID', ssid), ('WIFI_PASS', password)]:
        f.write('#define ' + name + ' ' + json.dumps(value, ensure_ascii=False) + '\n')
print('Configuração gravada localmente. Não compartilhe os cabeçalhos nem os binários.')
