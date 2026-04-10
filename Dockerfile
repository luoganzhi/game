# 使用 Nginx 镜像
FROM nginx:alpine

# 复制文件到 nginx 目录
COPY . /usr/share/nginx/html

# 暴露端口
EXPOSE 80

# 启动 nginx
CMD ["nginx", "-g", "daemon off;"]
