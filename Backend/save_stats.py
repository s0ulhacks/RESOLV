
import json
from dataset_loader import load_dataset, compute_stats

df = load_dataset("Backend/data/nibss_fraud_dataset.csv", sample_size=50_000)
stats = compute_stats(df)

# Convert any non-serializable types
for key, val in stats.items():
    if hasattr(val, 'tolist'):
        stats[key] = val.tolist()
    elif hasattr(val, 'item'):
        stats[key] = val.item()

with open("Backend/data/dataset_stats.json", "w") as f:
    json.dump(stats, f, indent=2)

print("Stats saved.")