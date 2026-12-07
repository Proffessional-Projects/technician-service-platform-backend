#!/bin/bash
. ~/.nvm/nvm.sh
. ~/.bashrc

cd /home/ubuntu

pm2 start ecosystem.config.js
