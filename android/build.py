"""Build with Python 3.9+, Android SDK 35 and JDK 17. No network or Gradle."""
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent
sdk = Path(os.environ['ANDROID_HOME'])
tools = Path(os.environ.get('BUILD_TOOLS',sdk / 'build-tools' / '35.0.0'))
platform = sdk / 'platforms' / 'android-35' / 'android.jar'
java = Path(os.environ['JAVA_HOME']) / 'bin'
jar = Path(os.environ.get('ANDROID_JAR',platform))
keystore = Path(os.environ['CHAT_KEYSTORE']).resolve()
dest = Path(sys.argv[1]).resolve()
if dest.exists() or dest.suffix != '.apk' or not keystore.is_file():
    sys.exit('Choose a new .apk output and an existing signing key.')
ext = '.exe' if os.name == 'nt' else ''
def run(*args):
    subprocess.run([str(a) for a in args], check=True)
with tempfile.TemporaryDirectory() as tmp:
    build = Path(tmp)
    assets = build / 'assets'
    assets.mkdir()
    for name in ('index.html','style.css','config.js','store.js','extras.js','voice.js','bubbles.js','library.js','appearance.js','media.js','delivery.js','companion.js','mobile.js','mobile.css','prompts.json','app.js'):
        shutil.copyfile(root.parent/'frontend'/name,assets/name)
    shutil.copyfile(root.parent/'LICENSE',assets/'LICENSE.txt')
    aapt = tools / ('aapt2'+ext)
    shutil.copytree(root/'res',build/'res')
    shutil.copyfile(root/'AndroidManifest.xml',build/'AndroidManifest.xml')
    run(aapt,'compile','--dir',build/'res','-o',build/'res.zip')
    run(aapt,'link','-o',build/'raw.apk','-I',jar,'--manifest',build/'AndroidManifest.xml',
        '-A',assets,build/'res.zip')
    classes = build/'classes'
    classes.mkdir()
    run(java/('javac'+ext),'-encoding','UTF-8','--release','8','-classpath',jar,
        '-d',classes,*sorted((root/'src').glob('*.java')))
    run(java/('java'+ext),'-cp',tools/'lib/d8.jar','com.android.tools.r8.D8','--min-api','29',
        '--lib',jar,'--output',build,*sorted(classes.rglob('*.class')))
    with zipfile.ZipFile(build/'raw.apk','a') as apk:
        apk.write(build/'classes.dex','classes.dex',compress_type=zipfile.ZIP_DEFLATED)
    run(tools/('zipalign'+ext),'-p','4',build/'raw.apk',build/'aligned.apk')
    signer=[java/('java'+ext),'-jar',tools/'lib/apksigner.jar']
    run(*signer,'sign','--ks',keystore,'--ks-pass','env:CHAT_SIGN_PASS','--v4-signing-enabled','false',
        '--out',build/'signed.apk',build/'aligned.apk')
    run(*signer,'verify','--verbose','--print-certs',build/'signed.apk')
    with open(build/'signed.apk','rb') as src,open(dest,'xb') as dst:
        shutil.copyfileobj(src,dst)
