import base64
import io
from flask import Flask, jsonify, request
from flask_cors import CORS
from PIL import Image, ImageOps
import pytesseract

app = Flask(__name__)
CORS(app)


def decode_base64_image(raw_b64: str) -> Image.Image:
    # Remove prefixo "data:image/jpeg;base64," caso exista
    if "," in raw_b64:
        raw_b64 = raw_b64.split(",", 1)[1]
    image_bytes = base64.b64decode(raw_b64)
    return Image.open(io.BytesIO(image_bytes))


def preprocess_for_ocr(img: Image.Image) -> Image.Image:
    rgb = img.convert("RGB")
    gray = ImageOps.grayscale(rgb)
    # Melhora contraste e escala para leitura de nomes e numeração (ex.: 021/165)
    w, h = gray.size
    if w > 0 and w < 1000:
        scale = 1000 / w
        gray = gray.resize((int(w * scale), int(h * scale)))
    return ImageOps.autocontrast(gray)


@app.get("/health")
def health():
    return jsonify({"status": "ok"}), 200


@app.post("/ocr")
def ocr_endpoint():
    payload = request.get_json(silent=True) or {}
    image_b64 = payload.get("imageBase64")

    if not image_b64 or not isinstance(image_b64, str):
        return jsonify({"error": "Campo 'imageBase64' é obrigatório.", "text": ""}), 400

    try:
        img = decode_base64_image(image_b64)
        processed = preprocess_for_ocr(img)
        text = pytesseract.image_to_string(processed, lang="eng+por")
        return jsonify({"text": text.strip()}), 200
    except Exception as exc:
        return jsonify({"error": str(exc), "text": ""}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)