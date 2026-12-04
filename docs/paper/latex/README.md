# Validation paper (English, LaTeX)

`paper.tex` is the English version of the validation paper; `paper.pdf` is the compiled copy.

Build:

    latexmk -pdf paper.tex

Figures in `fig/` are vector PDFs without titles (the LaTeX captions carry them). Redraw them from the validation data with:

    cd .. && python3 data.py && python3 plot.py en --latex
