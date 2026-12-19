set -eo pipefail
clang++ -std=c++17 -O3 -framework CoreGraphics -framework CoreFoundation -framework CoreText masks.cpp -o /private/tmp/leemask
/private/tmp/leemask
node optical.cjs
