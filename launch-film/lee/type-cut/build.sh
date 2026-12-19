set -e
clang++ -O3 -std=c++17 -framework CoreGraphics -framework CoreText -framework CoreFoundation type-cut/film.cpp -o /private/tmp/lee-type
