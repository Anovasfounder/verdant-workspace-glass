set -e
clang++ -O3 -std=c++17 -framework CoreGraphics -framework CoreText -framework CoreFoundation paper.cpp -o /private/tmp/paper
