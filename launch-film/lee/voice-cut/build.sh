set -e
clang++ -O3 -std=c++17 -framework CoreGraphics -framework CoreText -framework CoreFoundation voice-cut/film.cpp -o /private/tmp/lee-voice
