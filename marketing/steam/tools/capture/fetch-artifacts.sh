#!/bin/bash
# fetch-artifacts.sh RUN DIR: download every film-c-* artifact of a run into DIR/<name>/
RUN=$1; DIR=$2; mkdir -p $DIR
gh api "repos/larvuz2/poolpanic/actions/runs/$RUN/artifacts?per_page=100" --jq '.artifacts[]|select(.name|startswith("film-c-"))|"\(.id) \(.name)"' | while read id name; do
  [ -d $DIR/$name ] && continue
  mkdir -p $DIR/$name; gh api repos/larvuz2/poolpanic/actions/artifacts/$id/zip > $DIR/$name.zip && (cd $DIR/$name && unzip -oq ../$name.zip) && rm $DIR/$name.zip; done
ls $DIR
