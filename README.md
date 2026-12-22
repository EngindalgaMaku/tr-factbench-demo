# TR-FactBench · Canlı demo

[Türkçe iddia doğrulama](https://trfactbench.kodleon.com) · [Araştırma ve veri](https://github.com/EngindalgaMaku/tr-factbench) · [Model](https://huggingface.co/angeldust007/tr-factbench-electra-lora)

Burdur Mehmet Akif Ersoy Üniversitesi, Fen Bilimleri Enstitüsü  
Engin Dalga · Danışman Prof. Dr. Serkan Ballı

Türkçe kaynak metni, soruyu ve iddiayı girin. Türkçe ELECTRA ve TR-FactBench LoRA adaptörü dört sınıf için olasılık üretir. Karar yalnızca kaynak metne göre verilir. Model yanılabilir. Örneklerin tümü gösterim için yazılmıştır.

## Çalıştırma

    docker build -t tr-factbench-demo .
    docker run --rm -p 127.0.0.1:8000:8000 --cpus 2 --memory 3g tr-factbench-demo

Tarayıcıda http://127.0.0.1:8000 adresini açın. İlk derlemede Hugging Face üzerinden sabit model sürümleri indirilir ve SHA-256 değerleri kontrol edilir. Çalışma zamanında model yereldir. Bir sürecin tek model yüklemesi ve aynı anda en çok bir çıkarım yapması amaçlanır. CPU_THREADS değişkeninin varsayılan değeri 2'dir.

Docker olmadan Python 3.12+ ile boş bir sanal ortamda çalıştırmak için

    python -m pip install torch==2.11.0 --index-url https://download.pytorch.org/whl/cpu
    python -m pip install -r requirements.txt
    python model_files.py
    python -m uvicorn app:app --port 8000 --no-access-log

## Arayüz ve API

- Türkçe ve İngilizce arayüz aynı Türkçe modeli kullanır. Metin çevrilmez.
- GET /health model hazır olduğunda HTTP 200 döndürür.
- POST /api/verify JSON biçiminde context, question ve claim alanlarını alır. Üç alan da zorunludur. Yanıt label, scores ve tokens alanlarını içerir.
- Model girdisi iki bölümden oluşur. İlk bölüm [CONTEXT] ve kaynak metindir. İkinci bölüm [QUESTION] ile soruyu ve [CLAIM] ile iddiayı içerir. Özel belirteçlerle birlikte toplam 512 token sınırını aşan istekler HTTP 422 ile reddedilir.
- Uygulama metinleri veya sonuçları diske kaydetmez. Sunucu ve ağ hizmetleri bağlantı verilerini işleyebilir. Kişisel veya gizli bilgi göndermeyin.

## Kontrol

Uygulama çalışırken `python smoke_test.py` ile dört örneği ve sınır kontrollerini çalıştırabilirsiniz. Başka bir dağıtımı sınamak için ilk parametre olarak HTTPS adresini verin. Bu küçük test araştırmadaki değerlendirme kümesinin yerine geçmez.

Manrope yazı tipi SIL Open Font License 1.1 kapsamında dağıtılır. Lisans metni static/fonts/OFL.txt dosyasındadır.
