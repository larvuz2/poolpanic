# A ready machine for Pool Panic: the tools the previous environment had (Node 22, git, gh, Python with numpy, scipy and
# Pillow, ffmpeg, ImageMagick, Xvfb, Playwright's Chromium, headless Blender 4.5). The repo itself is not baked in: clone
# it into /work and run `npm ci` there and in desktop/.
#
#   docker build -t poolpanic-dev docs/handoff/        (from the repo's root)
#   docker run -it --rm -v "$PWD/poolpanic:/work/poolpanic" -e ANTHROPIC_API_KEY -e GH_TOKEN -e FAL_KEY poolpanic-dev
FROM ubuntu:24.04
COPY setup-ubuntu.sh /tmp/setup-ubuntu.sh
RUN bash /tmp/setup-ubuntu.sh && rm -rf /var/lib/apt/lists/* /root/.npm/_cacache
ENV NODE_PATH=/usr/lib/node_modules
WORKDIR /work
CMD ["bash"]
