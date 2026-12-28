"""Sinh gpt2-gia.onnx: mô hình giả vài chục KB, đúng tên đầu vào và đầu ra của GPT-2 trong Transformer Explainer.

Dùng để thử nút “Tải GPT-2” và “Sinh token” mà không phải tải 600 MB. Chữ đoán ra chỉ phụ thuộc tổng mã token của câu.
Hai hệ số SLOPE và OFFSET được giải sao cho “The capital of France is” cho ra “ Paris”, rồi thêm chữ ấy vào thì cho ra “.”.
Chạy lại khi cần: pip install onnx && python gpt2-gia.py
"""
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto as T, helper as h, numpy_helper

VOCAB = 50257
# Tổng mã token: 9088 cho câu gốc, 9088 + 6342 khi có thêm “ Paris” (6342). Mã của dấu chấm là 13.
SLOPE = (13 - 6342) * pow(6342, -1, VOCAB) % VOCAB
OFFSET = (6342 - 9088 * SLOPE) % VOCAB
SUFFIXES = ["attn", "attn_scaled", "attn_masked", "attn_softmax", "attn_dropout"]


def const(name, value, dtype):
    return numpy_helper.from_array(np.array(value, dtype=dtype), name)


nodes = [
    # Bảng attention n × n: mỗi token nhìn đều các token đứng trước, tam giác phía sau bị che.
    h.make_node("Shape", ["input"], ["shape"]),
    h.make_node("Gather", ["shape", "one_index"], ["n"], axis=0),
    h.make_node("Concat", ["one", "n", "n"], ["square"], axis=0),
    h.make_node("ConstantOfShape", ["square"], ["score"], value=h.make_tensor("v", T.FLOAT, [1], [0.5])),
    h.make_node("Trilu", ["score"], ["lower"], upper=0),
    h.make_node("Equal", ["lower", "zero"], ["hidden"]),
    h.make_node("Where", ["hidden", "minus_inf", "score"], ["masked"]),
    h.make_node("Softmax", ["masked"], ["weights"], axis=-1),
    # Điểm cho từng token trong từ điển: cao nhất ở (tổng mã token × SLOPE + OFFSET) mod số từ, xa một mã thì kém 20 điểm.
    h.make_node("ReduceSum", ["input"], ["total"], keepdims=0),
    h.make_node("Mul", ["total", "slope"], ["scaled_total"]),
    h.make_node("Add", ["scaled_total", "offset"], ["shifted_total"]),
    h.make_node("Mod", ["shifted_total", "vocab"], ["target"]),
    h.make_node("Range", ["start", "vocab_scalar", "step"], ["ids"]),
    h.make_node("Sub", ["ids", "target"], ["gap"]),
    h.make_node("Abs", ["gap"], ["distance"]),
    h.make_node("Cast", ["distance"], ["distance_f"], to=T.FLOAT),
    h.make_node("Mul", ["distance_f", "penalty"], ["score_f"]),
    h.make_node("Reshape", ["score_f", "logit_shape"], ["linear_output"]),
]
sources = dict(zip(SUFFIXES, ["score", "score", "masked", "weights", "weights"]))
outputs = []
for layer in range(12):
    for head in range(12):
        for suffix in SUFFIXES:
            name = f"block_{layer}_attn_head_{head}_{suffix}"
            nodes.append(h.make_node("Identity", [sources[suffix]], [name]))
            outputs.append(h.make_tensor_value_info(name, T.FLOAT, [1, "n", "n"]))
outputs.append(h.make_tensor_value_info("linear_output", T.FLOAT, [1, VOCAB]))
constants = [
    const("one_index", [1], "int64"), const("one", [1], "int64"), const("zero", 0, "float32"), const("minus_inf", -np.inf, "float32"),
    const("slope", SLOPE, "int64"), const("offset", OFFSET, "int64"), const("penalty", -20, "float32"), const("vocab", VOCAB, "int64"), const("start", 0, "int64"), const("vocab_scalar", VOCAB, "int64"),
    const("step", 1, "int64"), const("logit_shape", [1, VOCAB], "int64"),
]
graph = h.make_graph(nodes, "gpt2_gia", [h.make_tensor_value_info("input", T.INT64, [1, "n"])], outputs, constants)
model = h.make_model(graph, opset_imports=[h.make_opsetid("", 14)])
model.ir_version = 8
onnx.checker.check_model(model)
target = Path(__file__).with_name("gpt2-gia.onnx")
target.write_bytes(model.SerializeToString())
print(target.name, target.stat().st_size, "byte")
