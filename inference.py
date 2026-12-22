import os

from model_files import BASE, LORA, folder, prepare

LABELS = ("supported", "partially_supported", "contradicted", "unverifiable")
LIMIT = 512


class Verifier:
    def __init__(self):
        import torch
        from peft import PeftModel
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        prepare()
        torch.set_num_threads(int(os.getenv("CPU_THREADS", "2")))
        adapter = str(folder(LORA))
        self.tokenizer = AutoTokenizer.from_pretrained(adapter, local_files_only=True)
        base = AutoModelForSequenceClassification.from_pretrained(
            str(folder(BASE)), num_labels=4, local_files_only=True, use_safetensors=True
        )
        self.model = PeftModel.from_pretrained(base, adapter, local_files_only=True).eval()
        self.predict("Kütüphane pazartesi açılır.", "Kütüphane ne zaman açılır?", "Kütüphane pazartesi açılır.")

    def predict(self, context, question, claim):
        import torch

        pair = self.tokenizer(
            f"[CONTEXT] {context}", f"[QUESTION] {question} [CLAIM] {claim}",
            return_tensors="pt", truncation=False, verbose=False,
        )
        length = pair["input_ids"].shape[1]
        if length > LIMIT:
            return {"error": "too_long", "tokens": length, "limit": LIMIT}
        with torch.inference_mode():
            logits = self.model(**pair).logits[0]
            probs = torch.softmax(logits, dim=0).tolist()
        return {"label": LABELS[logits.argmax().item()], "scores": dict(zip(LABELS, probs)),
                "tokens": length}
