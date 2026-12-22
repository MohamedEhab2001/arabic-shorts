"""Encrypt a render before transferring it from the runner."""
from cryptography.hazmat.primitives import serialization,hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from pathlib import Path
import os,sys
def wrap(data):
    key=AESGCM.generate_key(256)
    nonce=os.urandom(12)
    public=serialization.load_pem_public_key(Path(__file__).with_name("render.pub").read_bytes())
    encrypted=public.encrypt(key,padding.OAEP(padding.MGF1(hashes.SHA256()),hashes.SHA256(),None))
    return encrypted+nonce+AESGCM(key).encrypt(nonce,data,None)
if __name__=="__main__":
    p=Path(sys.argv[1])
    Path(sys.argv[2]).write_bytes(wrap(p.read_bytes()))
