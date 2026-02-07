### Raspberry Pi 3B+ - Setup rapide

- OS: Raspberry Pi OS Lite récent
- Installe Miniforge (ARM) puis crée l'environnement `clipforge`

### Installer Miniforge
1. Télécharge l'installeur ARM depuis le site Miniforge.
2. Donne les droits d'exécution à l'installeur.
3. Lance l'installation.
4. Recharge le shell.

Exemple (à adapter selon le nom du fichier):
```bash
chmod +x Miniforge3-Linux-aarch64.sh
./Miniforge3-Linux-aarch64.sh
source ~/miniforge3/etc/profile.d/conda.sh
```

### Créer et activer l'environnement
```bash
cd workers
conda env create -f environment.yml
conda activate clipforge
```

Vérifie que l'env est actif:
```bash
python -c "import sys; print(sys.prefix)"
```

### Paquets système utiles
- git
- ffmpeg (déjà fourni par conda dans l'env)

### Cloner et configurer
```bash
git clone <ton_repo> clipforge
cd clipforge
cp configs/example.env .env
mkdir -p shared/renders
```

### Optimisations
- Activer un petit swap (512 Mo)
- Dissipateurs si rendu long
- Vérifier la température
```bash
vcgencmd measure_temp
```